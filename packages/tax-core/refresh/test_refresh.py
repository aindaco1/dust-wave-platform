import io
import tempfile
import unittest
import zipfile
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from build import BASE, bindings, candidate, direct_groups, save
from sources import UTC, alaska, alaska_zips, fetch, ppm, source
from streamlined import combined, general_rates, sst_rows, streamlined, unanimous_zips, revision_date

NOW = datetime(2026, 12, 27, tzinfo=UTC)
GROUP = {'1.2': ('COOK', '', ['60001'])}


def record(age=1, rate=92500):
    meta = {'url': 'https://tax.illinois.gov/file', 'sha256': 'a' * 64,
            'updated': (NOW - timedelta(days=age)).isoformat().replace('+00:00', 'Z')}
    return date(2026, 12, 1), None, [meta], {'1.2': [rate]}


class RefreshTests(unittest.TestCase):
    def test_no_clock_reset_on_copy_or_at_exact_cutoff(self):
        old = candidate('IL', record(89), GROUP, [], NOW)
        self.assertEqual(candidate('IL', record(), GROUP, [old], NOW), old)
        self.assertIsNone(candidate('IL', record(), GROUP, [old], NOW + timedelta(days=1)))
        self.assertIsNone(candidate('IL', record(90), GROUP, [], NOW))
        with self.assertRaisesRegex(ValueError, 'Future'):
            candidate('IL', record(-1), GROUP, [], NOW)

    def test_oldest_input_controls_freshness(self):
        row = record()
        row[2].extend(record(95)[2])
        self.assertIsNone(candidate('IL', row, GROUP, [], NOW))

    def test_reject_truncation_range_precision_and_schema_changes(self):
        groups = {**GROUP, '1.3': ('LAKE', '', ['60002'])}
        with self.assertRaisesRegex(ValueError, '20%'):
            candidate('IL', record(), groups, [], NOW)
        for bad in [0, -1, 250001, 8.75]:
            with self.assertRaises(ValueError):
                candidate('IL', record(rate=bad), GROUP, [], NOW)
        self.assertEqual(ppm('8.875'), 88750)
        for bad in ['8e-2', 'NaN', '0.00001', '-2', '30', '1000000000000']:
            with self.assertRaises(ValueError):
                ppm(bad)
        with self.assertRaisesRegex(ValueError, 'Unexpected source'):
            fetch('http://tax.illinois.gov/insecure')
        with patch('sources.fetch', return_value=(b'no date', None)):
            with self.assertRaisesRegex(ValueError, 'Missing'):
                source('https://tax.illinois.gov/file')

    def test_no_overwrite_of_base_or_existing_output_on_failure(self):
        with self.assertRaises(ValueError):
            save(BASE, {})
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'data.json'
            path.write_text('keep')
            with self.assertRaises(TypeError):
                save(path, set())
            self.assertEqual(path.read_text(), 'keep')
            self.assertEqual(list(path.parent.iterdir()), [path])

    def test_competing_cities_and_states_do_not_silently_merge(self):
        def place(kind, state='IL'):
            return {'state': state, 'type': kind, 'name': kind}
        base = {'authorities': {'1': place('state'), '2': place('county'), '3': place('city'),
                                '4': place('city'), '5': place('district', 'IN')},
                'zipCodes': {'00001': ['1', '2', '3', '4'], '00002': ['1', '2', '5']}}
        self.assertEqual(bindings(base, 'IL'), {})

    def test_archive_limits(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('rates.csv', 'x' * 101)
        with self.assertRaisesRegex(ValueError, 'archive'):
            list(sst_rows(buf.getvalue(), True, 100))

    def test_sst_requires_matching_quarters_and_earlier_revision(self):
        start = date(2027, 1, 1)
        self.assertEqual(revision_date(start, 'NOV09'), date(2026, 11, 9))
        self.assertEqual(revision_date(start, 'JAN3'), date(2027, 1, 3))
        with patch('streamlined.sst_table', side_effect=[(start, {}, []), (NOW.date(), {}, [])]):
            with self.assertRaisesRegex(ValueError, 'quarters'):
                next(streamlined(NOW.date(), GROUP, 'KS'))

    def test_whole_zip_requires_unanimity_in_any_file_order(self):
        def row(kind, county='091', through='29991231', lo='66008', hi='66008'):
            r = [''] * 89
            r[:3] = [kind, '20000101', through]
            if kind == 'A':
                r[15] = lo
            else:
                r[17], r[19] = lo, hi
                if kind == '4':
                    r[18], r[20] = '0010', '0020'
            r[22:25] = ['20', '20', county]
            return ','.join(r)

        def accepted(lines, minimum=(0, 0, 0)):
            return set(unanimous_zips(lines, 'KS', '20270101', '20270331', minimum))

        full = row('Z')
        self.assertEqual(accepted([row('4'), full, row('A')]), {'66008'})
        self.assertEqual(accepted([row('4'), row('A')]), set())
        self.assertEqual(accepted([full, row('A', '123', through='20261231')]), {'66008'})
        for conflict in [full, row('A', '123'), row('4', '123'), row('Z', '123'),
                         row('4', lo='66009', hi='66007'), row('A', through='20270201')]:
            self.assertEqual(accepted([conflict, full]), set())
            self.assertEqual(accepted([full, conflict]), set())
        with self.assertRaisesRegex(ValueError, 'Incomplete'):
            accepted([full], (1, 1, 0))
        with self.assertRaises(ValueError):
            accepted([full, 'Z,20270101,29991231'])

    def test_sst_never_guesses_at_components(self):
        rates = ['20,45,20,0.065,0,0,0,20000101,29991231', '20,00,091,0.01475,0,0,0,20000101,29991231']
        table = general_rates(rates, '20', '20270101', '20270331')
        signature = ('', '091', '', '', ())
        self.assertEqual(combined('KS', signature, table, {}), 79750)
        self.assertIsNone(combined('KS', ('', '091', '100', '', ()), table, {}))
        self.assertIsNone(combined('KS', ('', '091', '', '', ('ST', '9', '79')), table, {}))
        self.assertIsNone(combined('TN', ('', '091', '100', '', ()), table, {}))
        with self.assertRaisesRegex(ValueError, 'Overlapping'):
            general_rates(rates + [rates[-1]], '20', '20270101', '20270331')
        changing = [rates[0], rates[1].replace('29991231', '20270131'), rates[1].replace('20000101', '20270201')]
        self.assertIsNone(combined('KS', signature, general_rates(changing, '20', '20270101', '20270331'), {}))
        wa = {('45', '53'): 65000, ('01', '63000'): 41600}
        self.assertIsNone(combined('WA', ('01726', '', '63000', '', ()), wa, {'01726': 105000}))

    def test_cross_state_or_unlisted_zip_is_not_a_direct_candidate(self):
        base = {'authorities': {'1': {'state': 'TN', 'type': 'state'}}, 'zipCodes': {'66008': ['1']}}
        postals = {'66008': {'KS': []}, '66009': {'KS': [], 'MO': []}, '66010': {'KS': []}}
        self.assertEqual(list(direct_groups(base, postals, 'KS')), ['z66010'])

    def test_alaska_checks_caps_inside_outside_and_matching_borough_schedule(self):
        start = date(2026, 12, 1)
        sheet = [tuple([None] * 11 + ['totalsalestax', 'effectivedate'])]
        row = ['99556', 'AK', 'KENAI PENINSULA', 9036, '', None, None, 0, 3, 0, 0, 3, NOW]
        general = [[], [], [], ['', 'Borough Tax Rate'], ['Kenai Peninsula Borough', .03, 9036, '', NOW, NOW, None]]
        titles = ['Is there a sales tax cap on a ' + item + '?' for item in ('single item', 'transaction', 'single service')]
        caps = [['', 'Tax cap (Y/N)']] + [['Kenai Peninsula Borough', 'Y', title, 500, 15]
                                         for title in titles + ['Vehicle Sale']]
        rows = sheet + [row] * 150
        self.assertEqual(alaska_zips(rows, general, caps, start), {})
        start = date(2027, 1, 1)
        self.assertEqual(alaska_zips(rows, general, caps, start), {'z99556': [30000]})
        self.assertEqual(alaska_zips(rows + [row[:6] + ['O'] + row[7:]], general, caps, start), {})
        self.assertEqual(alaska_zips(rows, general, caps[:-1], start), {})
        caps[-1][3] = 250
        self.assertEqual(alaska_zips(rows, general, caps, start), {})

    def test_veto_one_member_of_a_shared_key_and_enforce_coverage(self):
        groups = {'1.2': ('COOK', '', ['60001', '60002', '60003', '60004', '60005'])}
        item = candidate('IL', record(), groups, [], NOW, {'60005'})
        self.assertEqual(item['zipCount'], 4)
        self.assertEqual(item['excludedZips'], ['60005'])
        with self.assertRaisesRegex(ValueError, '20%'):
            candidate('IL', record(), groups, [], NOW, {'60004', '60005'})

    def test_partial_boundaries_can_veto_a_different_state(self):
        row = [''] * 89
        row[:3] = ['A', '20270101', '29991231']
        row[15] = '82930'
        row[22:25] = ['49', '49', '043']
        claims = {'82930': {'WY'}}
        self.assertEqual(unanimous_zips([','.join(row)], 'UT', '20270101', '20270331', (0, 0, 1), claims), {})
        self.assertEqual(claims['82930'], {'UT', 'WY'})

    def test_ak_without_listing_still_requires_dated_source_files(self):
        with patch('sources.fetch', return_value=(b'<html></html>', None)) as request:
            with self.assertRaisesRegex(ValueError, 'Missing agency modification date'):
                next(alaska(NOW.date(), {}))
            self.assertEqual(request.call_args.args[0],
                             'https://arsstc.org/wp-content/uploads/2026/12/ARSSTC-Sales-Tax-Rate-Sheet-12-1-26.xlsx')
