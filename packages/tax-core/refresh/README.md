# Reviewing state sales tax rates

[Open tax data refresh](../../../.github/workflows/open-tax-data.yml) runs Mondays at 09:17 UTC
and on manual dispatch. One read-only Linux job checks agency files and builds
a candidate. It uses no persisted checkout credentials, customer data, service tokens or
database. A changed candidate is a review warning with a 30-day artifact.
Malformed downloads, conflicting tables, insufficient coverage and test failures
fail the job. An expired edition cannot be renewed by a successful run.

## Sources and meaning

Tax Core checks 19 states. The number with active ZIPs changes with each
effective date and each source's independent 90-day lifetime. A reviewed state
may have only a few qualifying ZIPs or no active edition at all.

The [licensed ZIP index](../data/open-us-tax.NOTICE) remains pinned. For the
state feeds, its authority IDs and names are a crosswalk only. Each entry in
`state-rates.json` uses either a complete combination of authority IDs or a
`z`-prefixed five-digit ZIP published by the state. Rates use integer parts per
million. ZIPs in an edition's `excludedZips` are removed even when they share an
authority set with a supported ZIP. The resolver never adds these totals to the old rates. Existing
address exclusions apply. Other states keep the original expiration and fall
back to the consumer's regional estimate. Local coverage is partial in every
state. County and city names cannot identify street-level taxes.

| State | Agency and matching rule |
| --- | --- |
| AK | [Alaska Remote Seller Sales Tax Commission](https://arsstc.org/business-sellers/tax-rates/) monthly ZIP and general workbooks. Require a single borough, matching filing code, effective date, rate and four verified cap entries. Skip city and inside/outside rows. |
| AZ | [Department of Revenue](https://azdor.gov/business/transaction-privilege-tax/tax-rate-table) monthly business code 017. County total plus matched city retail rate. |
| CA | [CDTFA](https://cdtfa.ca.gov/taxes-and-fees/sales-use-tax-rates.htm) current city and county table matched to the dated CDTFA-95 edition. The upcoming workbook starts on its effective date. Skip qualified rows. |
| FL | [Revenue](https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx) general 6% plus the county total on annual DR-15DSS. Review the state base with the annual revision. |
| AR, GA, KS, MN, ND, TN, UT, VT, WA, WI, WY | Streamlined Sales Tax [rates](https://www.streamlinedsalestax.org/ratesandboundry/Rates/) and [boundaries](https://www.streamlinedsalestax.org/ratesandboundry/Boundary/) for the same quarter. Apply the checks below. |
| IL | [IDOR machine-readable files](https://tax.illinois.gov/research/taxrates/sales-tax-rate-machine-readable-files.html) for general merchandise receipts. Match municipality and county together. Exclude overrides and duplicate keys. |
| MO | [DOR rate tables](https://dor.mo.gov/taxation/business/tax-types/sales-use/rate-tables/) general sales column 0000. Use base rows only and ignore special subdistricts that require an address. |
| NY | Read general rates and component lines on the [latest quarterly ST-100](https://www.tax.ny.gov/pdf/current_forms/st/st100.pdf). Require exact reporting-code agreement with the [standing jurisdiction schedule](https://www.tax.ny.gov/pdf/publications/sales/pub718.pdf). The return can describe a prior quarter. The standing table vetoes discrepancies and has no power to extend freshness. |
| VA | [Virginia Tax annual instructions](https://www.tax.virginia.gov/sites/default/files/vatax-pdf/2026-760py-instructions.pdf) for the current tax year only. Require agreement with the [ST-1 locality schedule](https://www.tax.virginia.gov/sites/default/files/taxforms/sales-use-tax/any/st-1-any.pdf) and skip any ZIP with a competing locality rate. |

## Boundary and rate checks

The [Streamlined Sales Tax technical guide](https://www.streamlinedsalestax.org/docs/default-source/technology/technology-guide-january-2021.pdf)
describes ZIP rows as the lowest applicable rate. Require exactly one
whole-ZIP row and check every overlapping ZIP+4 and address record. Any
disagreement on reporting code, county, city, class or districts blocks the
entire ZIP. A supplied ZIP+4 cannot select an exception. Reject partial
quarters, competing rates, missing components and unsupported districts.
Track record counts by type so a missing section cannot expand coverage.

- Require a positive local increment. TN and WA never stack a city with a
  county. For WA, also require the exact [DOR combined rate by location code](https://dor.wa.gov/taxes-rates/sales-use-tax-rates/local-sales-use-tax).
  Only supported district types in GA, KS, MN and WA are eligible.
- Require a single state in the postal reference or existing crosswalk and
  reject competing state claims. The pinned [Census geography file](https://www.census.gov/geographies/reference-files/2020/geo/relationship-files.html)
  can only block estimates. A ZIP Code Tabulation Area approximates geography.
  It cannot establish a tax rate, a postal address or a new publication date.
- Alaska uses a conservative $500 maximum subtotal validated against every
  accepted cap schedule. Tennessee uses $300, the lowest single-article limit
  in the [state manual, chapter 9](https://comptroller.extglb.tn.gov/content/dam/tn/revenue/documents/tax_manuals/august-2026/sales-use-tax-manual.pdf).
  Above those amounts, the quote falls back because lines and article counts
  are unavailable. Review these limits with the underlying schedules.

Only NY and FL break out state and local parts. Other states supply a combined
estimate. All amounts are general retail estimates. Product rules, exemptions,
nexus, shipping, settlement and New Mexico GRT stay with the consumer.

## Verification and release

Use Python 3.11 or newer in a dedicated virtual environment and a supported
Node release. From the Platform root run

```sh
python3 -m venv /tmp/platform-tax
. /tmp/platform-tax/bin/activate
python -m pip install --only-binary=:all: --require-hashes -r packages/tax-core/refresh/requirements.txt
python -B -m unittest discover -s packages/tax-core/refresh
export STATE_TAX_CANDIDATE=/tmp/state-rates.json
python -B packages/tax-core/refresh/build.py --output "$STATE_TAX_CANDIDATE"
node --test packages/tax-core/test/*.test.js
diff -u packages/tax-core/data/state-rates.json "$STATE_TAX_CANDIDATE"
```

1. Compare the file hashes and agency tables, effective dates, newly missing
   places, totals and sample calculations. File SHA-256 values identify received
   bytes over HTTPS. Agencies do not supply signatures. California's dynamic HTML
   hash covers parsed rows so daily page changes cannot reset its clock.
2. Freshness starts at the oldest source update, using the earlier dated
   revision where supplied, including SST filename dates. Repeated digests retain their previously reviewed
   timestamp. At 90 days exactly, or before a period starts, quotes fall back.
   The end date is exclusive. Changes take effect on the state's local calendar.
   Split time zones use the more conservative boundary. Quarterly and annual
   sources can leave gaps. Never change a timestamp to close a gap.
3. Retain at least 1,000 ZIPs overall and 80% of the larger of the reviewed
   baseline and previous coverage for each edition. For crosswalk feeds the
   baseline is the number of eligible ZIPs. For state ZIP files it is the
   measured unambiguous coverage in the reviewed parser configuration. A changed base index requires its own mapping review. Review real
   coverage reductions even below these thresholds. A missing file, upstream
   format change or disagreement requires investigation. Rerun after correcting
   it. Do not publish a partial build.
4. Commit a reviewed candidate in Platform, update dated regression tests and immutable
   package versions, and run the full tests. Advance Pool, Store and Burners
   independently through their pin tests and release gates. Each app can revert
   its pin and expectations together. Reverting never resets source age.
