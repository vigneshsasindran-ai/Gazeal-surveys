# Survey pricing change — 17 December 2026

## Source and owner decisions
- Private upload: `Gazeal Surveys- Seller Marketing (1).pdf`, page 2, artifact `2c1536a5-b711-45fb-a9f4-47af70929333`. Read locally; upload was NOT made public or copied into application assets.
- Apply new rates **only to new orders**. Existing unsigned orders retain the legacy schedule; signed fees remain unchanged. No database migration.
- Authorised **offline pricing checks only** for this task. No live workflow testing or delivery.

## New VAT-inclusive schedule: `seller-marketing-v2`

| Property value | 1 to 3 beds | 4 to 5 beds |
| --- | --- | --- |
| Up to £999,999 | £795 | £995 |
| £1,000,000 to £1,499,999 | £995 | £1,195 |
| £1,500,000 to £1,999,999 | £1,195 | £1,395 |

- At exactly £2,000,000 and above: individual quotation.
- Six or more bedrooms at any value: individual quotation.
- Grade 1 listed: individual quotation.
- Grade 2 or 2*: add £200 to a fixed price. Do not invent a fixed total in quote-only cases.

## Existing-order schedule: `legacy-v1`
An absent version means legacy, not the current list. Legacy rows (1–3 / 4–5 / 6+):
- Below £1M: £776 / £1,006 / £1,374.
- £1M to below £1.5M: £1,006 / £1,235 / £1,604.
- £1.5M to below £2M: £1,235 / £1,466 / £1,834.
- £2M to below £2.5M: £1,718 / £2,063 / £2,408.
- £2.5M+ or Grade 1: quotation; Grade 2/2* +£200 for fixed prices.

## Data flow / implementation
1. `backend/routes/leads.py`: stamp server-owned CURRENT_PRICING_VERSION on new lead AND agreement at order creation. Clients cannot override this field. Current starts when this application version handles the new order, not a wall-clock cutoff.
2. `backend/pricing.py`: pure schedules, validation and version resolution. No integrations, environment or database imports. Keep in sync with JS rules below.
3. `backend/routes/agreements.py`: expose order price-list version in public context. Already accepted returns before repricing. Pending acceptance validates inputs and displayed fee against order version before writes/sends. Canonical price and version stored in snapshot. Only a successful pending-to-accepted conditional update proceeds to existing notifications; repeat losers return before downstream work.
4. `frontend/src/lib/survey-pricing.js`: shared pricing-only helpers for all brands, table rows, quote notes, input parsing. UI/branding components remain separate.
5. Five `pricing-calculator*.jsx` components: public default current schedule; agreement receives own schedule. Signed snapshot stays displayed exactly as stored and controls disabled. Empty/invalid values emit no quote or fee, rather than retaining a default/previous value. Invalid initial props remain unset. Slider endpoints reflect schedule.
6. Five `survey-pricing-table*.jsx` components: current three-row/two-column table plus separate quote notes. Desktop and mobile amounts share data. HH table stays unused, HH pricing route redirect unchanged.
7. Five agreement pages: missing version explicitly selects legacy; pass accepted snapshot/read-only state. Confirmation summaries receive versioned calculator result. Surface validation errors as returned by backend.

## Email, PDFs, admin and integrations
- Reviewed templates and amount mentions. Email bodies contain no fixed survey fee amounts needing replacement. Property asking-price examples are not survey fees.
- Sealed signed PDFs/email attachments already read the agreement snapshot; they now receive the server-validated versioned snapshot. No changes to legal text, due dates, recipients, providers or notification routing.
- Admin/Excel survey fees already read stored snapshots; new HH internal accounting uses new fees without exposing them to sellers. Quote-only remains 'Bespoke quote', not zero.
- Harrisons seller confirmation, agreement, modal and PDF retain agency-paid/no-fee behaviour.
- Survey guide PDF contains no fixed survey rates. Existing dated signed sample PDF (£1,006) and historical exports were intentionally not repriced: they represent the legacy schedule, not current pricing.
- No new integration or mocked API. No actual email, PDF generator, RPSA, Slack or PM function invoked for checking.

## Verification and limitations
- Final foreground offline scripts: 1,121/1,121 pure Python/static checks and 3,805/3,805 JS parity/controlled ReactDOMServer/parser/static checks. Final invalid-prop render observations: none.
- Covers both schedules at 504 combinations, six current standard rates, supplements, thresholds, six-bed quotes, input validation, legacy fallback, locked signed snapshots, five tables/calculators and Harrisons fee suppression.
- Source/AST confirms server version stamping, validation before side effects, pending-only acceptance update and early exit for duplicate acceptance. This is NOT an executed API or concurrent database test.
- Harness-only Link/SurveyGuide placeholders are **MOCKED**. Real pricing/calculator/table modules execute offline with a strict import allowlist. No product API is mocked.
- No endpoints, browser, screenshots, MongoDB, .env, credentials, orders or send-capable functions accessed. Full app builds/browser interaction, persistence/concurrency, actual API response codes, email/PDF generation/delivery and third-party flows remain unverified.
- Reports: `test_reports/iteration_15.json`, `iteration_16.json` (with final main-agent follow-up); final script outputs in `offline_checks/pricing/{python_results,frontend_results}.json`.
- Owner review/real workflow validation remains next. Do not run these or any other tests for future work without fresh permission.