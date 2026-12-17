# Isolated offline pricing checks

Authorised scope: pricing helper execution, static source inspection and controlled ReactDOMServer rendering only. Read `/app/memory/TESTING_RULES.md` before using these scripts. Never substitute an existing application test suite.

Run in the foreground from the workspace, without loading environment files:

```
python /app/offline_checks/pricing/check_pricing.py
node /app/offline_checks/pricing/check_frontend.cjs
```

The Python script imports **only** the application module `backend/pricing.py`, after checking its imports are stdlib `math` only. Route files are parsed/compiled as text, never imported or executed. Python bytecode writing is disabled.

The Node script uses installed local Babel/React tooling, with config discovery disabled. Its application-source allowlist is exactly the pricing helper, five calculators and five tables. Agreement pages and App.js are parsed only. Unknown imports fail closed. **MOCKED harness-only** Link and SurveyGuide components are inert placeholders; no real router, guide, application entrypoint or API is loaded. No product API mocking is used. React effects are not executed by server rendering.

## Final follow-up results — iteration 16

- Python/pure pricing/static: **1,121 / 1,121 passed** (14 added acceptance AST assertions).
- JavaScript parity, controlled rendering and source parsing: **3,805 / 3,805 passed** (227 added checks).
- Retained 504 valid combinations across both schedules, all bedroom/listed groups and 28 values including exact/fractional boundaries. Independent expected matrix assertions precede JS parity comparisons. Current fees remain £795/£995, £995/£1,195 and £1,195/£1,395; £2M+, 6+ and Grade 1 require a quote; Grade 2/2* adds £200 to fixed prices. Legacy rules remain separate.
- Retained all five calculators' 504-case renders, historical locked fee/quote and disabled fieldset checks, desktop/mobile table cells, and HH hideFee's 504-case fee/quote/VAT suppression checks.
- Added 50 pure parser cases and two parser-only sequences: empty, zero, invalid, non-numeric, fractions/exponents, nonfinite/oversized values, currency/grouping/whitespace, whole values and the £100M cap. These sequences are NOT React state-transition tests.
- Added nine static checks per brand: nullable initial value/state, finite-positive touched gate, unconditional parser-result storage including null, gated blur, snapshot/null emission and dependencies/readOnly, summary/HH covered gates, bedroom/listed changes without invented value, and null-safe slider plus two endpoint ticks.
- Added 120 controlled unset/invalid-initial-prop renders across both versions (HH normal/hidden), and ten requireTouch renders. All suppress fee/quote/covered labels until a valid touched value exists. Null/zero thumbs render at the minimum. HH fee-free unset UI stays fee-free.
- Three Python source files compiled in memory; seventeen frontend modules parsed offline. Both scripts now exit nonzero for recorded assertion failures.

## Review outcome and main-agent final follow-up

1. **Oversized integer regression resolved:** `10**400` now produces ValueError, with range checking preceding math.isfinite. No API status was tested.
2. **Blank-input safeguard confirmed at the authorised levels:** pure parser returns null for blank/invalid/zero input; all five handlers statically store that result, and hasValue gates emission and summary. SSR confirms initial unset/invalid states, but does not execute event handlers, effects or transitions.
3. **Critical acceptance safeguard confirmed by AST/source only:** `agreements.py:954-961` awaits update_one with exactly `{token, status: pending}` and `$set: update_set`; the set changes status to accepted and contains the canonical snapshot. The immediate `not accepted.modified_count` branch reads only status, returns already_accepted for accepted status, otherwise raises 409. It cannot fall through to doc.update, PDF generation, email builders/sends, package/audit writes, background delivery scheduling, fan-out or Slack notification. All inspected acceptance effects follow that branch. An already-accepted document cannot match THIS conditional snapshot write, so duplicate acceptance cannot overwrite its snapshot through this write. This is not actual DB/concurrency verification or a guarantee about other status-writing routes or exactly-once delivery.
4. **Tick labels corrected statically:** all five sliders retain minimum and version-dependent maximum only. No visual review performed.
5. **Invalid initial-prefill observation resolved after iteration 16:** main agent normalised nonfinite, nonnumeric, nonpositive and out-of-range initial values to null in all five calculators. Both isolated scripts were rerun in the foreground: 1,121/1,121 and 3,805/3,805 passed, with `render_observations: []` and no NaN warning. The testing agent did not modify product files; the main agent applied this fix.

The first expanded Python run exposed two harness-only AST Load/Store comparison mismatches; comparing unparsed syntax corrected those assertions. The final main-agent foreground rerun passed all checks and cleared all render observations. These permissions were task-specific; obtain fresh owner permission before future test runs.

**NOT TESTED:** end-to-end flows, actual API response codes, authentication, MongoDB persistence, acceptance effects, email/PDF generation or delivery, Slack/RPSA/ProcessMaker integrations, client-side event/effect execution, or browser/visual/responsive interactions. No network, environment-file access, credentials, production data creation/modification, migration or product-file edits occurred.