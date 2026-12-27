# Reviewing state sales tax rates

[Open tax data refresh](../../../.github/workflows/open-tax-data.yml) runs Mondays at 09:17 UTC
and on manual dispatch. One read-only Linux job checks agency files and builds
a candidate. It uses no persisted checkout credentials, customer data, service tokens or
database. A changed candidate is a review warning with a 30-day artifact.
Malformed downloads, conflicting tables, insufficient coverage and test failures
fail the job. An expired edition cannot be renewed by a successful run.

## Sources and meaning

The [licensed ZIP index](../data/open-us-tax.NOTICE) remains pinned. For the
state feeds, its authority IDs and names are a crosswalk only. Each entry in
`state-rates.json` maps a complete combination of IDs to integer parts per
million. The resolver never adds these totals to the old rates. Existing
address exclusions apply. Other states keep the original expiration and fall
back to the consumer's regional estimate. Local coverage is partial in every
state. County and city names cannot identify street-level taxes.

| State | Agency and matching rule |
| --- | --- |
| AZ | [Department of Revenue](https://azdor.gov/business/transaction-privilege-tax/tax-rate-table) monthly business code 017. County total plus matched city retail rate. |
| CA | [CDTFA](https://cdtfa.ca.gov/taxes-and-fees/sales-use-tax-rates.htm) current city and county table matched to the dated CDTFA-95 edition. The upcoming workbook starts on its effective date. Skip qualified rows. |
| FL | [Revenue](https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx) general 6% plus the county total on annual DR-15DSS. Review the state base with the annual revision. |
| GA, KS | Streamlined Sales Tax [rates](https://www.streamlinedsalestax.org/ratesandboundry/Rates/) and [boundaries](https://www.streamlinedsalestax.org/ratesandboundry/Boundary/) for the same quarter. Require one complete ZIP record with no active address or ZIP+4 overrides, and all applicable general sales rates. |
| IL | [IDOR machine-readable files](https://tax.illinois.gov/research/taxrates/sales-tax-rate-machine-readable-files.html) for general merchandise receipts. Match municipality and county together. Exclude overrides and duplicate keys. |
| MO | [DOR rate tables](https://dor.mo.gov/taxation/business/tax-types/sales-use/rate-tables/) general sales column 0000. Use base rows only and ignore special subdistricts that require an address. |
| NY | Read general rates and component lines on the [latest quarterly ST-100](https://www.tax.ny.gov/pdf/current_forms/st/st100.pdf). Require exact reporting-code agreement with the [standing jurisdiction schedule](https://www.tax.ny.gov/pdf/publications/sales/pub718.pdf). The return can describe a prior quarter. The standing table vetoes discrepancies and has no power to extend freshness. |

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
   revision where supplied. Repeated digests retain their previously reviewed
   timestamp. At 90 days exactly, or before a period starts, quotes fall back.
   The end date is exclusive. Changes take effect on the state's local calendar.
   Split time zones use the more conservative boundary. Quarterly and annual
   sources can leave gaps. Never change a timestamp to close a gap.
3. Retain at least 1,000 ZIPs overall and 80% of eligible coverage for each new
   edition. A changed base index requires its own mapping review. Review real
   coverage reductions even below these thresholds. A missing file, upstream
   format change or disagreement requires investigation. Rerun after correcting
   it. Do not publish a partial build.
4. Commit a reviewed candidate in Platform, update dated regression tests and immutable
   package versions, and run the full tests. Advance Pool, Store and Burners
   independently through their pin tests and release gates. Each app can revert
   its pin and expectations together. Reverting never resets source age.
