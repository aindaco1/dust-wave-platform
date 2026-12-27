import io
import tempfile
import unittest
import zipfile
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from build import BASE, bindings, candidate, save
from sources import UTC, fetch, ppm, source, sst_rows, streamlined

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

    def test_sst_requires_matching_period_and_whole_zip(self):
        start = date(2027, 1, 1)
        rates = ['20,45,20,0.065,0,0,0,20000101,29991231', '20,00,091,0.01475,0,0,0,20000101,29991231']
        row = [''] * 89
        row[:3] = ['Z', '20000101', '29991231']
        row[17] = row[19] = '60001'
        row[22:25] = ['20', '20', '091']
        full = ','.join(row)
        row[0], row[18], row[20] = '4', '0010', '0020'
        for lines, result in [([full], {'1.2': [79750]}), ([full, ','.join(row)], {}), ([full, full], {})]:
            with patch('sources.sst_table', side_effect=[(start, {}, rates), (start, {}, lines)]):
                self.assertEqual(next(streamlined(NOW.date(), GROUP, 'KS', '20'))[3], result)
        with patch('sources.sst_table', side_effect=[(start, {}, rates), (NOW.date(), {}, [full])]):
            with self.assertRaisesRegex(ValueError, 'quarters'):
                next(streamlined(NOW.date(), GROUP, 'KS', '20'))

    def test_archive_limits(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('rates.csv', 'x' * 101)
        with self.assertRaisesRegex(ValueError, 'archive'):
            list(sst_rows(buf.getvalue(), True, 100))
