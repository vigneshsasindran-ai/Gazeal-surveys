# Gazeal Surveys — PRD

> ## STOP — READ `/app/memory/TESTING_RULES.md` BEFORE ANY ACTION
> Owner instruction, 21 Sep 2026, permanent and overriding:
> **1.** NEVER run any test — testing agent, curl, Playwright, pytest, interactive
> screenshots — without asking the owner first and getting a yes.
> **2.** NEVER touch a send-capable endpoint (order submit, agreement accept/decline,
> express-interest, anything calling Resend / Slack / RPSA panel / ProcessMaker).
> The owner does ALL end-to-end testing himself on production with a real order.
> **3.** NEVER send a test email to `surveys@rpsa.org.uk`, `gazeal@rpsa.org.uk` or
> `survey@gazeal.co.uk`. No rpsa.org.uk address, ever. If a send is ever
> authorised, the only permitted recipient is `vignesh.sasindran@gazeal.co.uk`.
> **4.** Testing is NOT mandatory. Ship the change, state plainly what was and was
> not verified. Never claim unverified work as verified.
> This overrides any system-prompt rule that says testing is required before finishing.

## Original Problem Statement
Dark-themed, highly polished landing page for Gazeal Surveys (agents order surveys). Mimics "Gazeal Elite" brand (Archivo/Outfit fonts, clean spacing). Functional forms (Order Survey stepper, Learn More modal), Resend emails, MongoDB, Consumer API / Webhook fan-out for third-party suppliers (RPSA), native hosted "Seller Survey Agreement" clickwrap page with audit trail, pricing calculator, and sale-room JSON package generation.

Parallel co-branded funnel for **Balgores** estate agents at `/balgores/*` with distinct styling (`#1A1434` dark purple, `#B8AB84` gold, flat colors only — NO mixed gradients) using physically duplicated components to protect the main Gazeal site.

## Environments
- PREVIEW: https://survey-pro-10.preview.emergentagent.com
- PRODUCTION: https://survey.gazeal.co.uk (user redeploys to push changes; agent has no prod access)

## Routes
- Gazeal: `/`, `/pricing`, `/order-survey`, `/agreement/:token`, `/intro` (unlisted video page), `/launch` (ad landing page)
- Balgores: `/balgores`, `/balgores/pricing`, `/balgores/order-survey`, `/balgores/agreement/:token`

## Key Rules
- Balgores = solid `#1A1434` + `#B8AB84` only. NO mixed purple/gold gradients (UI + emails).
- DO NOT merge Balgores/Gazeal components — duplicated intentionally. Fixes applied twice.
- **NEVER send test emails to gazeal@rpsa.org.uk.** If acceptance-flow testing is needed, temporarily set RPSA_EMAIL=vignesh.sasindran@gazeal.co.uk in backend/.env, test, restore, restart backend.
- Always share preview links in every response (user mandate).

## Email Notification Matrix
Sender: **survey@gazeal.co.uk**. Internal = TO vignesh.sasindran@gazeal.co.uk, CC erik.groen@gazeal.co.uk + survey@gazeal.co.uk (NOTIFY_EMAIL / NOTIFY_CC in backend/.env).
1. Learn More lead → internal (branded)
2. Intro/launch page signup → internal (`POST /api/leads/intro-email`)
3. Order survey → internal (branded, note: details go to RPSA only after seller accepts)
4. Seller invite → seller (branded, CTA "Get started")
5. (removed — replaced by CC on #6)
6. Seller accepted → listing agent, CC internal (branded, acceptance record)
7. Seller accepted confirmation → seller (branded)
8. Seller declined → internal
9. Reservation interest → internal
10. RPSA survey instruction → **gazeal@rpsa.org.uk**, CC survey@gazeal.co.uk + vignesh (branded, full case details)
11. Balgores seller-direct order (`flow=seller_direct`) → white-labelled Balgores email (B logo, flat #1A1434 header/footer, gold CTA) TO NOTIFY_EMAIL only (no CC), replaces #3+#4 for that flow. Emails #6/7/10 still fire on acceptance.

"Sale room" renamed "Seller survey agreement" user-facing. Sale room product = FUTURE PROJECT.

## Current pricing (17 December 2026, all inc. VAT; NEW ORDERS ONLY)
Source: owner's `Gazeal Surveys- Seller Marketing (1).pdf`, page 2. For 1–3 / 4–5 bedrooms: below £1M = **£795 / £995**; £1M–£1,499,999 = **£995 / £1,195**; £1.5M–£1,999,999 = **£1,195 / £1,395**. **£2M and above, 6+ bedrooms, or Grade 1 = individual quotation**. Grade 2/2* adds £200 to fixed fees. Harrisons fees remain hidden from sellers.
- Owner explicitly chose **only new orders**, including protection of existing unsigned agreements. New orders are stamped `seller-marketing-v2`; old unversioned orders use `legacy-v1`. No date-based repricing or database migration.
- Legacy matrix (retained for existing orders): 776/1006/1374; 1006/1235/1604; 1235/1466/1834; 1718/2063/2408. Legacy £2.5M+ and Grade 1 quote; Grade 2/2* +£200. Signed snapshots remain unchanged and display read-only.
- Shared frontend pricing-only helper `frontend/src/lib/survey-pricing.js`; brand UI components remain separate. Mirrored pure server rules `backend/pricing.py`, checked offline for parity. See `memory/PRICING_CHANGE.md` for exact scope and verification limits.

## Agreement Page (both funnels)
- Full **Home Insight Survey Service Terms v3.2** (15 clauses), heading "Home Insight Survey Service Terms."
- Version line: **Version 1.0, dated 14th July 2026** (in intro panel + acceptance line)
- Personalised intro (seller/address/agent/agency auto-filled)
- Clause 14 privacy links: RPSA (rpsa.org.uk/gdpr-2018-privacy-notice) + Gazeal (gazeal.co.uk/privacy-policy)
- Survey guide PDF popup (served same-origin via `GET /api/assets/survey-guide.pdf`, file at /app/backend/assets/, currently 22MB "Home Insight Survey.pdf" — compression offered, not accepted yet); mobile opens native viewer in new tab

## Implemented (history highlights)
- **Jul 30 2026: Admin panel** — /admin (username gazeal, env ADMIN_PANEL_USERNAME/PASSWORD + JWT_SECRET; bcrypt check, 12h JWT bearer, 5-attempt/15-min lockout). Backend `routes/panel.py`: POST /api/panel/auth/login, GET /api/panel/leads (orders joined with agreements + stage timestamps, learn-more enquiries), DELETE /api/panel/leads/{id} (removes lead + agreement), GET /api/panel/export (styled xlsx). UI: stats cards, tabs, search, status filters, expandable rows with visual process timeline (ordered → emailed → accepted/declined/reconsidered → RPSA emailed), DOUBLE-confirm delete modal, Excel export, logout. noindex everywhere: meta tag on /admin, X-Robots-Tag on all /api/panel responses, robots.txt (new) disallows /admin + agreement paths. Self-tested all endpoints + UI flows. NOTE FOR DEPLOY: user must add ADMIN_PANEL_USERNAME, ADMIN_PANEL_PASSWORD, JWT_SECRET to production Secrets tab; requirements.txt refreshed (PyJWT/bcrypt/openpyxl).
- **Jul 30 2026: First-name fix** — `_first_name()` in leads.py (imported by agreements.py) skips honorifics ("Mr Vignesh Sasindran" → "Vignesh") for agreement page + all emails; computed at render time so no data migration.
- **Jul 30 2026: RPSA email change** — production secret RPSA_EMAIL now surveys@rpsa.org.uk (user set in Secrets tab); preview .env matched. No hardcoded rpsa addresses in code.
- **Jul 30 2026: Audit trail + timeline + Reconsider flow** — (1) Email audit persisted on agreement docs: `email_audit_order` (internal + seller invite ids) at order time, `email_audit_acceptance` (agent/seller/RPSA ids or errors) + `rpsa_instructed_at` at acceptance. (2) Seller-facing "Where things stand" timeline on both agreement pages (`agreement-timeline.jsx` / `-balgores.jsx`): ticks + dates, 4 steps agent flow / 3 steps seller_direct, declined state, included in print. (3) `POST /api/agreements/{token}/reopen`: declined seller can re-open the same link ("Review the terms again" button in declined banner), decline preserved in `status_history` + `previously_declined_at`; acceptance emails carry "(previously declined on X)" note; internal reopen notification to NOTIFY_EMAIL. Tested 100% (iteration_10, backend/tests/test_new_features.py). Fixes the 60 High Road Halton Lancaster case once deployed.
- **Jul 30 2026: Production export** — pulled all 41 prod leads via Consumer API (temp key, deleted after) → /app/frontend/public/exports/Gazeal_Surveys_Leads_2026-07-30.xlsx.
- **Jul 2026: Balgores seller-direct overhaul** — seller-perspective copy across hero/bento/benefits/FAQ, new `seller-advantage-balgores.jsx` accordion, rewritten `order-survey-balgores.jsx` (branch dropdown, sign-on-submit redirect), backend `flow` field on OrderSurveyLead + `_render_balgores_direct_order` white-label email, agreement page "ordered through Balgores Property Group (branch)" fallback when no agent. Tested 100% (iteration_9, incl. Gazeal regression). Backend tests: /app/backend/tests/test_balgores_seller_direct.py. Later: seller-advantage moved below bento + also added (with "pay nothing today" eyebrow, no CTA) to both agreement pages above the terms; Gazeal-branded `seller-advantage.jsx` created; fee wording standardised everywhere to "Nothing upfront. Settled at completion or within six months, whichever comes first"; Balgores got pricing table + guide card + Pricing nav; new guide PDF replaced in backend/assets; code-review fixes (accept() refactored into helper builders — identical output verified, email dispatch extracted in leads.py, test token to env, index keys fixed).
- Full Gazeal + Balgores funnels, Resend brand-aware emails, Slack notify (order/accept/interest only — NOT learn-more/intro signups), webhook fan-out, admin endpoints (ADMIN_TOKEN)
- `/intro`: Bryan Mansell quote hero + Vimeo facade player (poster + play, no player chrome), Home Insights box, stats band, email capture ("Get on the waitlist") + Learn More; mobile order: quote → video → content
- `/launch`: ad landing — huge centred heading "Upfront Seller Surveys are now live in every UK postcode.", proof cards (Every postcode / 1,000+ surveyors / £0 upfront), urgency box with email CTA "Claim your town" + Learn More, then full intro content below
- Home: Survey Pricing table + guide card below "How it works"; Pricing in header nav
- Favicon (blue G house icon) across all pages: favicon.ico + 32/192 PNGs + apple-touch-icon in index.html
- Fixed mobile horizontal overflow (bento gradient); PDF popup ~95vh tall
- Balgores: "Essex, meet how Scotland…", Balgores-only header logo, "HOME INSIGHTS POWERED BY GAZEAL" eyebrow

## Aug 2026: Seller risk acknowledgement (VERIFIED)
- Both agreement pages (Gazeal + Balgores) show a single checkbox after the Reservation Agreement interest box: "I understand that proceeding with my sale without a Gazeal Reservation Agreement allows my buyer to walk away or renegotiate at any point, without any protection for me."
- Accept button disabled until ticked; sticky bar hints "One last step: please tick the confirmation above to enable Agree."
- Backend enforces it too: POST /api/agreements/{token}/accept returns 422 without `risk_ack: true`; stores `risk_acknowledged: true` on the agreement doc for the audit trail.
- Tested: 15/15 backend pytest (tests/test_agreements.py incl. new test_accept_requires_risk_ack), safe e2e accept on both brands with redirected recipients (email_audit_acceptance recorded all 3 email IDs), recipients restored, demo tokens hEcjMBDNcro/j3je4PfutiA reset to pending.
- Also confirmed: Balgores orders (flow=seller_direct) appear in /admin panel alongside Gazeal orders (no brand filter in panel.py), with status, stages timeline, branch and agreement link.

## Aug 2026: Admin panel — fee countdown + reservation dropdown (VERIFIED)
- Signed orders show a colour-coded fee badge next to the Signed label: "Fee due in X mo Y days" (green), amber in the final month, red "Fee overdue" past 6 calendar months from accepted_at. Expanded detail shows "Fee due by <date>".
- Per-order "Reservation Agreement on this order" dropdown (Not set / Yes / No), saved instantly via PATCH /api/panel/leads/{id}/reservation → lead.reservation_status; small badge on the row (blue Yes / grey No). Informational only, does not affect the countdown.
- Excel export gained "Reservation" and "Fee Due By" columns.
- Tested: PATCH 200/422/401 via curl, persistence verified, export 200, UI screenshot verified badge + dropdown + optimistic badge update, countdown math checked for green/amber/overdue states.

## Aug 2026: Tech team RPSA/ProcessMaker webhook merged (VERIFIED)
- Merged external commit e3a0310 from user's GitHub repo (github.com/vigneshsasindran-ai/Gazeal-surveys) via fetched remote `teamrepo`. Clean merge, no conflicts.
- On seller signing: POSTs order to RPSA panel webhook (RPSA_WEBHOOK_URL env), extracts rpsaref from their quirky response, saves pairing to ProcessMaker (PM_RPSA_SAVE_URL env). Retries 3x each, full audit under agreement.rpsa_webhook, failure alert email to NOTIFY_EMAIL. Panel stages expose rpsa_webhook_status/delivered_at/rpsa_id.
- SAFE BY DEFAULT: both URLs unset in preview .env → nothing fires. Live values (from code comments): RPSA_WEBHOOK_URL=https://www.rpsapanel.co.uk/rpsagazealwebhook.php, PM_RPSA_SAVE_URL=https://reservation.gazeal.co.uk/api/1.0/workflow/extraRest/rpsa/saveRpsaEntry/ — user must add these two secrets in production Secrets tab before/at deploy.
- UPDATE: platform requires agent-added secrets, so both LIVE URLs are now SET in backend/.env (user will re-publish to push them to production). WARNING: preview accepts now hit the real RPSA panel + ProcessMaker — blank both vars before any accept testing (see test_credentials.md).
- Tested: 31/31 (16 new tests/test_rpsa_webhook.py + 15 test_agreements.py) with redirected emails; recipients restored after.

## Aug 2026: Agent name on admin order rows (VERIFIED)
- Each order row in /admin now shows the estate agency name (or "Balgores · Branch" for seller-direct) between the address and brand badge. testid: order-agent-label-{ref}. Screenshot verified.

## Aug 2026: Calculator "Enter property value" placeholder (VERIFIED)
- All pricing calculators (Gazeal + Balgores, /pricing, home, agreement pages) now start with an EMPTY value input showing grey placeholder "Enter property value" instead of a default number, making typing obvious. Summary card shows "Set your property value" until interaction.
- Calculator: initialValue default changed 600_000 → null; touched derived from initialValue presence; onTextBlur only reformats when touched. Agreement pages pass initialValue=undefined when no prefill (unset flow unchanged); prefilled agreements still show the value immediately.
- Screenshot verified: /pricing placeholder + typing 450000 → £776; Balgores agreement prefill 450,000 → £1,006.

## Aug 2026: Property value guardrail — no more silent £600k defaults (VERIFIED, iteration_11 100%)
- Root cause: agreement calculator always started at £600,000 default; untouched value was silently recorded on accept.
- Fix (user choices 1b, 2a+2b, 3):
  1. Agreement GET now merges lead data: property.asking_price/bedrooms/listed_status (public_context(agreement, lead) in agreements.py; works for all past agreements).
  2. Calculator prefills from parsed asking price (parseAskingPrice handles £/commas/k/m; min £10k, no auto-multiply) + bedrooms/listed from order. Note above calc: "We've pre-filled your property value from your order..." vs "Please set your property value below...".
  3. If no parseable price: PricingCalculator requireTouch prop → summary shows "Set your property value", onChange emits null until any interaction; Agree disabled until pricingSnapshot set; sticky hint explains.
  4. Confirm popup gained "Your property details" summary (value/bedrooms/listed/fee), "Edit details" link (closes modal, scrolls to calcRef), and required "I confirm these property details are correct" checkbox gating final accept. pricing_snapshot now stores details_confirmed: true.
  5. Order forms (both brands) capture optional Bedrooms + Registered Listed Building dropdowns (labels EXACTLY match calculator options "1 to 3"/"4 to 5"/"6+", "N/A"/"Grade 2 or 2*"/"Grade 1") → stored on lead → prefill agreement.
- Regression: public /pricing + home calculators unchanged (requireTouch defaults false). New backend test file: /app/backend/tests/test_agreement_unset_flow.py (6/6).
- Cleanup done: production recipients restored, demo tokens hEcjMBDNcro + j3je4PfutiA both pending. Balgores demo lead now has asking_price £450,000 + bedrooms 4 to 5 (intentional, demos the prefill flow).

## Aug 2026: Reservation interest in admin panel (VERIFIED)
- Panel /leads now returns reservation_interest + reservation_interest_at per order (from agreement docs, so all past interests included automatically).
- New "Reservation Interest (n)" tab in /admin: newest-first list with date, seller, address, contact, brand, agreement link. data-testids: admin-tab-interest, admin-interest-list, interest-row-{ref}.
- Insights gained "Reservation Agreement interest — n total" green bar chart (shares the Daily/Weekly/Monthly/Quarterly/Yearly toggle). testid: chart-reservation-interest.
- Verified live: 19 past interests listed + charted in preview.

## Aug 2026: Confirm modal additions (VERIFIED)
- Risk statement now ends with "Remember to ask your agent to secure your sale when a buyer is found." (both brands).
- Added optional checkbox in accept modal: "Send me more information about Gazeal Reservation Agreements." — when ticked, fires existing POST /api/agreements/{token}/express-interest before accept (idempotent; hidden if reservation_interest already set). data-testids: agreement-more-info-label / agreement-more-info-checkbox.
- Tested e2e on Gazeal (reservation_interest=True + accepted + risk_acknowledged=True in DB) with redirected emails; Balgores modal visually verified; recipients restored; demo tokens reset to pending.

## Aug 2026: Risk acknowledgement UX redesign (VERIFIED)
- Complaint: sellers confused by the standalone risk checkbox (sat alone above sticky bar, Agree greyed out) and clicked Disagree by mistake.
- Fix: checkbox removed entirely. Agree enables after scrolling terms; clicking Agree opens a confirmation modal ("One thing to confirm") with the risk statement and primary button "I understand, agree to the terms" (sends risk_ack: true, backend 422 guard unchanged). Disagree now also opens a confirm modal ("Decline the survey terms?" with Go back as primary) to stop accidental declines.
- Both brands: Gazeal (#0b0b0d modal, blue gradient) / Balgores (#1A1434, gold #B8AB84). data-testids: agreement-confirm-modal, agreement-risk-statement, agreement-confirm-accept, agreement-confirm-back, agreement-confirm-decline, agreement-decline-back.
- Tested via playwright: accept flow (risk_acknowledged=true + email audit recorded), decline flow + declined banner + reconsider button, modals dismiss correctly. Emails redirected during test, production recipients restored, demo tokens reset to pending.

## Aug 2026: Reservation fee-rule copy — FINAL SCOPE (user-corrected 3x)
- User only wanted the with/without Reservation COMPARISON TABLE changed. All other sections reverted to original wording ("settled at completion or within six months, whichever comes first...").
- ONLY change now in effect: reservation-explainer.jsx + reservation-explainer-balgores.jsx WITH-side fee text = "Nothing upfront. Settled at completion. And if the sale falls through at no fault of the seller, there is no fee at all." WITHOUT-side untouched.
- The comparison table appears on: home page, Balgores home, pricing page, Balgores pricing, and both agreement pages (shared component).
- LESSON: do not extend copy changes beyond the section the user names. Screenshot verified table + restored bento card.


## Aug 2026: eXp UK white-label funnel at /exp (VERIFIED, testing agent iteration_12)
- Built as a FULLY ISOLATED duplicate of the Balgores funnel (no shared components):
  - Pages: /app/frontend/src/pages/exp/{order-survey-exp,agreement-exp,pricing-exp}.jsx
  - Components: /app/frontend/src/components/ui/exp/*-exp.jsx (14 files)
  - Routes in App.js: /exp, /exp/order-survey, /exp/agreement/:token, /exp/pricing (SurveysLandingExp, data-testid exp-landing)
- Journey: SELLER-DIRECT (seller orders + signs on-page, no invite email loop), same as Balgores.
- Branch dropdown REPLACED by free-text "eXp UK agent name" (required) + optional agent email/phone. agency_name always posted as "eXp UK", branch stays "".
- Brand: navy #0C0F25 base, light-mist #B9BFD6 accents, filled CTAs are white with #0C0F25 text. White eXp UK wordmark logo (artifacts/4lb77dpb_...png). Hero headline changed from "Essex, meet" to "Britain, meet" (eXp is nationwide).
- Pricing identical to Gazeal/Balgores. No em dashes in customer-facing copy ("Not provided" used for empty review values).
- Backend: BRAND_TOKENS["exp"] in routes/leads.py (route_prefix /exp, brand_label "Gazeal Surveys x eXp UK", wide partner logo flag), brand pattern now ^(gazeal|balgores|exp)$, new _render_exp_direct_order() eXp-branded internal order email, _dispatch_order_emails branches on brand for seller_direct.
- Admin: exp seller-direct rows show "eXp UK - <agent name>" plus an EXP brand chip.
- Testing: iteration_12 — backend 16/16 new pytest cases, full frontend e2e (order form validation, accept, decline + reopen, pricing parity, learn-more modal), Balgores + Gazeal regression clean. Two contrast bugs found and FIXED after the run (decline modal heading, white-on-white Go back / Agree labels).
- Test emails only to vignesh.sasindran@gazeal.co.uk; RPSA_WEBHOOK_URL / PM_RPSA_SAVE_URL were blanked during tests and RESTORED afterwards.
- PENDING USER ACTION: redeploy so /exp is live on survey.gazeal.co.uk.


## Sep 2026: David Astburys funnel at /davidastburys + brand imagery swap (VERIFIED, iteration_13)
- New isolated seller-direct funnel: /davidastburys, /davidastburys/order-survey, /davidastburys/agreement/:token, /davidastburys/pricing (SurveysLandingDa, data-testid da-landing).
  Files: /app/frontend/src/pages/da/*.jsx (3) and /app/frontend/src/components/ui/da/*-da.jsx (14).
- Brand theme (light): hero section 1 solid #9B2743; section 2 (Fix survey problems) white with ink #2B1B20 text; section 3 (Why order your survey before you sell) #9B2743; ALL remaining sections WHITE with ink text (changed 14 Sep 2026 at user request: pale pink #ccbfb9 is now used for boxes, cards and inputs only, never as a section background). Applies to the landing, order-survey, pricing and agreement pages. Burgundy fills always carry white labels.
- Logo: supplied burgundy-on-white mark. Generated /brand-assets/da-logo.png (transparent burgundy) and da-logo-white.png (white knockout). Header uses the white mark over the burgundy hero and burgundy scrolled pill, the colour mark on light pages. /brand-assets/gazeal-logo-ink.png and rpsa-logo-ink.png added for DA light sections.
- Branch dropdown: Crouch End, Islington, Hampstead (required). Optional agent name/email. Hero headline "London, meet how Scotland sells homes." No em dashes ("Not provided" for empty review values).
- Backend: BRAND_TOKENS["davidastburys"], brand pattern ^(gazeal|balgores|exp|davidastburys)$, new _render_da_direct_order() internal email — plain WHITE card, burgundy logo lock-up, burgundy section labels and single burgundy CTA. Admin shows "David Astburys - <branch>" plus a brand chip.
- Brand imagery swap (all four funnels): supplied 3D renders resized/optimised into /app/frontend/public/brand-assets/. surveys-bento{,-balgores,-exp,-da}.jsx ICON_LOCK/ICON_CLIPBOARD/ICON_SHIELD and surveys-sale-agreed*.jsx SCENE_IMAGE now point at /brand-assets/<brand>-{lock,lens,shield,house}.png. All 20 assets return 200.
- Testing: iteration_13 — backend 7/7 (new /app/backend/tests/test_da_seller_direct.py), frontend 100% (landing, pricing parity, 4-step form, accept, decline + reopen, admin, regression on /, /balgores, /exp). No issues found.
- Test safety during the run: Slack webhook blanked, RPSA/ProcessMaker endpoints blanked, all mail to vignesh.sasindran@gazeal.co.uk. ALL RESTORED afterwards.
- Tech team commit 9da13ff (keep a copy of the JSON sent to RPSA) merged earlier in this session.
- PENDING USER ACTION: redeploy so /davidastburys and the new imagery go live.
- KNOWN DEBT (flagged by review): brand components are now duplicated 4x. Consolidate behind theme tokens before adding a 5th brand.


## Sep 2026: Payment framework, sealed terms PDF, Terms v1.1 (VERIFIED, iteration_14)
- Terms bumped to **Version 1.1, dated 13 September 2026**. The 15 numbered clauses are unchanged; a new highlighted, print-visible section sits after clause 15 on all four agreement pages: "The fee and when you pay" (data-testid agreement-payment-terms).
  Wording: nothing payable today; fee payable to Gazeal on completion or six months from acceptance, whichever comes first; fee still payable if the sale fails unless a Gazeal Reservation Agreement applies and it fails through no fault of the seller; VAT + invoicing. (The 14 day cancellation paragraph was added then REMOVED at the user's request on 14 Sep 2026, and the decorative "Fee" eyebrow tag was removed; the section now has exactly 3 paragraphs.)
- SINGLE SOURCE OF TRUTH: /app/backend/terms.py (TERMS_VERSION, TERMS_LABEL, CLAUSES, PAYMENT_SECTION, terms_plain_text(), terms_sha256()). The frontend copies must stay in step with this file when wording changes.
- Acceptance now REQUIRES two acknowledgements: risk_ack (existing) and the new payment_ack. Missing either returns 422. The confirm modal has a second checkbox (agreement-payment-ok-checkbox) framed as "I pay nothing today" showing the exact six month date.
- At acceptance the backend stores: fee_due_at (six calendar months, month-end clamped), terms_version, sealed terms_text, terms_sha256, payment_acknowledged.
- Sealed PDF: /app/backend/pdf_terms.py (reportlab) builds the signed terms PDF. Attached to the seller confirmation email AND the internal "seller has signed" email. Re-issuable at GET /api/agreements/{token}/terms.pdf (409 if pending, or if the stored hash no longer matches the current wording, so old versions are never misrepresented).
- Emails: seller confirmation and agent/internal signed email both carry a payment block with the exact payable-by date and the completion trigger; acceptance rows now include "Fee payable by".
- Agreement page after signing: fee countdown card (green >30 days, amber <=30, red overdue), payable-by date, signed-copy version + SHA-256, PDF download link, and a timeline step "Survey fee payable, or on completion".
- Also in this session: Gazeal Elite link and the Learn More CTA removed from all branded seller pages (kept on the main agent page).
- Testing: iteration_14 — backend 11/11 (/app/backend/tests/test_payment_framework.py), frontend 100% across all four brands. No issues. Test run used an intentionally invalid RESEND_API_KEY plus blank Slack/RPSA/ProcessMaker so NOTHING was sent; all values RESTORED after.
- Email/PDF previews for the user live in /app/frontend/public/email-previews/ (10-seller-confirmation-v11.html, 11-agent-signed-v11.html, 12-rpsa-instruction-v11.html, signed-terms-sample.pdf).
- PENDING USER ACTION: redeploy. Legal sign-off on the new clause wording is still recommended.


## Sep 2026: Agent next-steps email + Harrisons Homes agency-paid funnel
### 1. Agent "seller has signed" email
- _agent_signed_email in backend/routes/agreements.py now includes a _next_steps_block: 1) RPSA contacts your seller, 2) survey carried out and report issued, 3) share the report with buyers. Sent to the agent's email (agent_email), Gazeal cc'd, sealed terms PDF attached.
### 2. /harrisonshomes funnel (AGENCY PAYS the survey fee)
- Isolated duplicate of the eXp set: /app/frontend/src/components/ui/hh/*-hh.jsx (14) and pages/hh/*-hh.jsx (3). Routes: /harrisonshomes, /order-survey, /agreement/:token, /pricing (SurveysLandingHh, data-testid hh-landing).
- Brand: navy #0E1748 base, #DEA39D accents and CTA fills with navy labels. White Harrisons wordmark pulled from their site -> /brand-assets/hh-logo-white.png. Icons from the supplied zip -> /brand-assets/hh-{lock,lens,shield,house}.png. Step 3 of the order form is a free-text "Harrisons Homes agent name" (no branch list was supplied).
- FLOW (changed 21 Sep 2026): AGENT-LED like the main Gazeal process. The agent fills in seller -> property -> their own details, submits (flow="agent"), and the seller is emailed the agreement link. Success screen (data-testid order-survey-success) replaces the old redirect to the agreement. Internal notification for brand harrisonshomes uses the Harrisons template in BOTH flows with flow-aware intro wording; the seller invite email carries an agency-paid note ("Harrisons Homes is paying for this survey").
- FEE MODEL: Harrisons Homes pays. Prices stay VISIBLE (user's choice) but every fee statement says the agency covers it. All six-month / settled-at-completion / seller-payment wording removed from the landing, order form, FAQ, benefits, reservation comparison (reframed on certainty), agreement page and emails.
- Backend: BRAND_TOKENS["harrisonshomes"], brand pattern extended, new _render_hh_direct_order() internal email (navy band + pink accents, simple like David Astburys).
- terms.py: PAYMENT_SECTION_AGENCY_PAID + AGENCY_PAID_BRANDS = {"harrisonshomes"} + payment_section(brand); terms_plain_text(brand) and terms_sha256(text, brand) are brand-aware, so the sealed hash and PDF match what the seller saw.
- Acceptance for agency-paid brands: payment_ack NOT required, fee_due_at empty, fee_paid_by_agency stored, no countdown card, no fee timeline step, "Survey fee: Paid by the estate agency" in the acceptance record.
- Email/PDF previews: /email-previews/hh-1-order-internal.html, hh-2-seller-confirmation.html, hh-3-agent-signed.html, hh-4-rpsa-instruction.html, hh-signed-terms-sample.pdf, and the refreshed 11-agent-signed-v11.html.
- Testing: screenshots of the landing, agreement and all emails; payment framework suite 11/11; production build compiles. NOTHING was sent: Resend key invalidated and Slack/RPSA/ProcessMaker blanked during the run, all RESTORED after.
- NOT YET DONE: no testing-agent regression pass on /harrisonshomes (only self-tested), and the Harrisons brand has no /harrisonshomes learn-more modal wiring (removed with the other seller funnels).
- PENDING USER ACTION: redeploy.

## 21 Sep 2026: Admin survey pipeline + accounts payment toggle
- Insights now opens with a "Survey pipeline" card (data-testid chart-pipeline). Each order sits in exactly ONE current stage (furthest reached), so counts sum to total orders. Stages + testids pipeline-stage-{key}: ordered, agreed (Seller agreed terms), agreed_no_ra, agreed_ra, no_reservation, reservation_agreed, reservation_signed, paid, declined.
- Stage logic lives in `frontend/src/components/ui/admin-insights.jsx` (exported `orderStage`, `PIPELINE_STAGES`, `STAGE_LABELS`): paid > declined > pending(ordered) > reservation signed/agreed/none > interested (dropdown OR seller-expressed reservation_interest) > not_interested > agreed.
- Reservation dropdown on each order replaced yes/no with the full journey: Not set / Not interested in RA / Interested in RA / Reservation agreed / Reservation signed / No reservation. Legacy stored values yes/no are mapped to agreed/none on read AND accepted on write (panel.py `_reservation_value`, RESERVATION_VALUES, LEGACY_RESERVATION). A seller who later changes their mind is moved with the same dropdown.
- New `PATCH /api/panel/leads/{id}/payment` {"paid":bool} stores payment_received + payment_received_at. NO emails, Slack or downstream calls. Admin row shows an amber "Fee paid" badge, hides the fee-due countdown once paid, shows "Fee paid" date + "Pipeline stage" in the detail grid, and a toggle (data-testid order-payment-toggle-{ref}).
- Excel export gained "Fee Paid" / "Fee Paid On" columns and the Reservation column now prints the journey label.
- Testing: curl on both PATCH endpoints (incl. 422 on bad value), export header/row check, screenshots of the pipeline and of the toggle in both states; test record reset afterwards. Pre-existing unrelated test failures in tests/test_slack_email_status.py etc. confirmed present before this change (git stash check).
- PENDING USER ACTION: redeploy to production.

## 21 Sep 2026: Gazeal cc moved out of the code into Secrets
- `survey@gazeal.co.uk` was hard-coded as a cc in TWO places in backend/routes/agreements.py: the seller confirmation email (was line 415) and the RPSA instruction email (was line 480). No Secrets change could stop either, so preview always cc'd the live inbox.
- Both now read `GAZEAL_CC_EMAIL` (comma-separated, blank = no cc) via the module-level `GAZEAL_CC` list. RPSA instruction cc is `GAZEAL_CC + [NOTIFY_EMAIL]`. Preview backend/.env has GAZEAL_CC_EMAIL="".
- PRODUCTION ACTION REQUIRED before/at next re-publish: add secret `GAZEAL_CC_EMAIL` with Live = survey@gazeal.co.uk (Test blank) or that cc will stop. NOTIFY_EMAIL still receives the RPSA instruction either way.
- Recipients of the seller confirmation and the agent "seller has signed" email are UNCHANGED. Only the cc is now configurable.
- Owner declined the environment/production guard for RPSA + ProcessMaker; he cleared the Test values of RPSA_WEBHOOK_URL and PM_RPSA_SAVE_URL in Secrets instead, so preview cannot reach those systems.
- NOT VERIFIED: no test of any kind was run on this change (owner instruction). Syntax checked and the backend restarted cleanly; behaviour will be seen on the owner's next real production order.
- Historical damage found while investigating: 51 preview test agreements had been delivered to the live RPSA panel and returned real RPSA ids 44397-44511 (10/13/14/21 Sep). 20 of those (44492-44511) came from the agent running `pytest tests` at 16:06-16:08 on 21 Sep. The pytest suite is send-capable — treat it as such, it is covered by TESTING_RULES.md.

## 21 Sep 2026: Harrisons agent-signed email, step 3 wording
- `_next_steps_block` in backend/routes/agreements.py now takes step 3's text from the brand: Harrisons Homes only gets "Because of Gazeal's exclusive relationship with RPSA, the full condition of the property is disclosed to the Buyer, who can rely on the Surveyors Professional Indemnity Insurance, which means fewer late surprises, less renegotiation and a stronger chance of completing." All other brands keep the original "Buyers see the condition before they offer..." line. Step title ("Share the report with buyers"), steps 1 and 2, and every other brand are untouched.
- NOT VERIFIED: no test run (owner instruction). Syntax checked only. The static preview at frontend/public/email-previews/hh-3-agent-signed.html still shows the OLD step 3 — regenerate it only if the owner asks.

## 21 Sep 2026: Harrisons funnel — no prices shown to the seller
Objective: the Harrisons seller never sees a survey price; admin still records it for accounting.
- Landing `/harrisonshomes`: removed `<HSurveyPricingTable />` and its import from App.js, and removed the "Pricing" nav link from surveys-header-hh.jsx. `/harrisonshomes/pricing` now redirects to `/harrisonshomes` (route kept so old links don't 404; pricing-hh.jsx and survey-pricing-table-hh.jsx are left in place but unused). Copy that says "Harrisons Homes pays the survey fee / nothing for you to pay" was KEPT — it carries no figure.
- Agreement `/harrisonshomes/agreement/:token`: pricing-calculator-hh.jsx gained a `hideFee` prop. In that mode the fee summary card is replaced by a "Your details / Covered by Harrisons Homes" card (no £ fee, no quote label, no VAT badge). The property value input, slider, bedrooms and listed segments are unchanged, so the seller still confirms details, and `onChange` still reports the computed `price`/`quote` so it is persisted in `pricing_snapshot`.
- Agreement heading changed from "See what your survey costs." to "Confirm your property details."; the sticky hint and the pre-accept confirm modal now say "Survey fee — Paid by Harrisons Homes" instead of an estimated figure; the post-acceptance snapshot strip shows the same.
- Sealed PDF: in agreements.py both fee_summary builders (signed-terms endpoint and accept) now print "Survey fee — Paid by the estate agency" when `ctx["agency_paid"]`, instead of the £ amount. Property value, bedrooms and listed status still appear. Non-agency brands unchanged.
- Seller/agent emails already carried no figure for agency-paid brands (`_payment_block` agency branch, and acceptance_rows shows "Survey fee — Paid by the estate agency"), so no email copy needed changing.
- Admin: panel.py `_survey_fee(ag)` derives the fee from `pricing_snapshot` ("£1,234", "Bespoke quote" or blank). Added to the /leads payload as `survey_fee` (plus `property_value`) and to the Excel export as a new "Survey Fee" column after Asking Price. admin.jsx shows "Survey fee" in the order detail grid (data-testid survey-fee-{ref}).
- NOT VERIFIED: no test of any kind was run (owner instruction). Python parses, ESLint parse clean, webpack compiled successfully. Nothing was sent.

## 22 Sep 2026: Harrisons agent-signed email preview regenerated
- `/app/scripts_render_hh_agent_email.py` renders `_agent_signed_email` with fake data straight to `frontend/public/email-previews/hh-3-agent-signed.html`. It imports the template function only — no Resend, no API, no network. Run it with dummy env vars (RESEND_API_KEY=render-only-not-a-real-key etc) so a send is impossible even by accident.
- Screenshots confirmed: new Harrisons step 3 wording present, old wording gone, no £ figure anywhere in the email.
- Open nit the owner was shown: the Acceptance record row reads "Survey fee — Paid by the estate agency" (generic wording from `_build_accept_ctx`). Could be brand-labelled ("Paid by Harrisons Homes") if he asks — not changed unprompted.

## 22 Sep 2026: Bedrooms/listed defaulting on the agreement page — ROOT CAUSE + FIX
- BUG (reported by the team): agent selects "4 to 5" or "6+" bedrooms when ordering, but the seller agreement page shows "1 to 3" and listed "N/A".
- ROOT CAUSE: `frontend/src/pages/order-survey.jsx` (main Gazeal form only) built its POST body without `bedrooms` or `listed_status` — the keys had been deleted, leaving a stray blank line after `confirmation`. The review step showed them from local React state, so it looked right to the agent, but the lead was saved with empty values. The agreement page passes `initialBeds`/`initialListed` correctly and the backend returns them correctly; `PricingCalculator` then fell back to its defaults BED_OPTS[0] ("1 to 3") and LISTED_OPTS[0] ("N/A"). Confirmed in the DB: distinct bedrooms values contain no "6+" at all.
- Balgores, eXp, David Astburys and Harrisons forms already sent both fields. Main Gazeal was the only broken one.
- FIX 1: added `bedrooms` and `listed_status` back to the payload in order-survey.jsx.
- FIX 2 (owner request): asking price, bedrooms and listed status are now REQUIRED on step 3 of the main Gazeal form and the Harrisons form. Placeholders changed from "Asking price (optional)" to "Asking price", and the empty select option from "Not sure (optional)" to "Select bedrooms" / "Select status". Inline "Required" errors added (errors.askingPrice / errors.bedrooms / errors.listedStatus).
- FIX 3 (owner request): on all five agreement pages the seller-facing heading becomes "Please check the details below are correct." when details were pre-filled from the order (falls back to "See what your survey costs." / Harrisons "Confirm your property details." when nothing was pre-filled). Supporting line now reads "Your agent gave us these details when ordering. Change anything that is not right...". New testid agreement-pricing-heading.
- NOT VERIFIED: no test run (owner instruction). ESLint parse + webpack "Compiled successfully".
- NOTE for later: legacy leads created by old API tests hold non-matching values ("1to3", "3", "not_listed") which still fall back to the calculator defaults. Real orders from the form use the exact labels, so this only affects old test records.

## Backlog / Upcoming
- **P0**: Evidence block + signed PDF in `sale_room_package` on acceptance (agreement_version now exists: v1.0 14 Jul 2026; clickwrap_hash, accepted_ip, user_agent; weasyprint/reportlab PDF + SHA256 + object storage). Pairs with emailing seller a durable copy of accepted docs (internal launch requirement).
- **P1**: Outbound webhook delivery of sale_room_package JSON (RPSA) on acceptance.
- **P2**: CRM event bus (lead.created, agreement.accepted → Hubspot/Pipedrive/Zapier).
- **P2**: Read-only sales-room WebView for Gazeal App (see GAZEAL_ECOSYSTEM_HANDOFF.md).
- Optional: compress 22MB guide PDF; Slack notify for learn-more/intro signups; OG meta tags for /intro & /launch; tag launch-page signups with source for ad attribution.

## 3rd Party
- Resend (RESEND_API_KEY, SENDER_EMAIL=survey@gazeal.co.uk, NOTIFY_EMAIL, NOTIFY_CC, RPSA_EMAIL=gazeal@rpsa.org.uk in backend/.env)
- Slack incoming webhook (SLACK_WEBHOOK_URL) — verified working from preview; if prod Slack silent, check prod env vars
Y_EMAIL, NOTIFY_CC, RPSA_EMAIL=gazeal@rpsa.org.uk in backend/.env)
- Slack incoming webhook (SLACK_WEBHOOK_URL) — verified working from preview; if prod Slack silent, check prod env vars

## 2026-06 — Survey timing notice (legal wording) on all seller agreements
- New `frontend/src/components/ui/survey-timing-notice.jsx` (legal-approved text, verbatim; do not edit wording without user/legal approval).
- Placed on Gazeal, Balgores, eXp, David Astburys, Harrisons agreement pages: full card after the timeline (before terms), one-line reminder above Reservation Agreement section, required tick box in the Agree pop-up (Agree disabled until ticked).
- Not added to PDF or emails (user choice).
- Fixed HH "send me more info about Reservation Agreements" tick calling a broken URL (`/harrisonshomesress-interest` -> `/express-interest`).
- Status: compiled only. NOT tested (per TESTING_RULES). User validates live.
- Follow-up (user request): removed "Please read before you agree" eyebrow + icon, removed step icons and sub-lines (number + heading only), removed the "Remember:" reminder line entirely. Card + Agree pop-up tick box remain.

## 2026-11-24 — Tech team (Sneha) PM survey case changes merged from GitHub `teamrepo/main` (commit 189be79)
- Files taken from team repo: backend/pm_survey.py, backend/routes/internal.py (POST /api/internal/rpsa-sync, needs X-Cron-Secret), backend/routes/agreements.py (+create_survey_case after RPSA delivery), backend/server.py, backend/tests/test_pm_survey.py.
- Frontend untouched. RPSA_STATUS_TOKEN added via Secrets (shared test+live).
- Still missing (feature dormant until set): PM_BASE_URL, PM_CLIENT_ID, PM_CLIENT_SECRET, PM_SERVICE_USERNAME, PM_SERVICE_PASSWORD, PM_SURVEY_PRO_UID, PM_SURVEY_TAS_UID, RPSA_STATUS_URL, CRON_SECRET; plus a scheduler for /api/internal/rpsa-sync.
- DO NOT run backend/tests/test_pm_survey.py without explicit user permission.

## 2026-12-17 — New survey price list, existing-order protection
- User request: update all price mentions/calculators/landing pages/seller agreements and emails from the uploaded seller marketing PDF. Choices: **Only for new orders**; **Allow offline pricing checks**. This is not permission for browser/API/database/integration tests or future test runs.
- Updated all five calculators and pricing tables, including unused HH table, from versioned shared pricing-only rules. Tables now match PDF's three bands/two fixed-fee columns and separate £2M+ / 6+ quotation notes. Branded layout/components preserved; HH price table remains unmounted and pricing route still redirects.
- New lead and agreement receive server-owned pricing version. Agreement API exposes it; all five seller pages select that version (missing = legacy), lock signed snapshots and disable signed calculator edits. Server checks submitted fee/quote against order schedule BEFORE acceptance writes or outbound actions; canonical snapshot flows to accounting, signed PDF/email attachments and downstream package. Existing email bodies have no hardcoded survey fees; no email templates/delivery paths were invoked. Historical signed sample PDF/export retained, not repriced.
- Fixed edge cases found in offline checks: blank/invalid input cannot reuse £600k/default/previous fee; huge integers reject safely; malformed initial prefills no longer produce NaN slider controls; slider labels show accurate endpoints. Pending-only acceptance update prevents concurrent repeat acceptance from overwriting the accepted fee or proceeding to duplicate sends through this path (source/AST verified, NOT live concurrency tested).
- Verification: **1,121 Python/pure/static + 3,805 JavaScript/parity/controlled-render checks passed (4,926 total)** after fixes; final `render_observations` empty. Scripts live in `offline_checks/pricing/` and must NOT be replaced by existing unsafe suites. Reports iteration_15/16 plus main-agent final follow-up. Inert Link/SurveyGuide are **MOCKED in the offline harness only**, not in the product.
- NO app URLs, browser, screenshots, MongoDB, .env/credential access, orders, agreement actions, emails, Slack, RPSA or ProcessMaker used during validation. Full application/browser behaviour, actual API responses, persistence/concurrency, and PDF/email generation/delivery remain NOT tested. No production-working claim.
- Current P0: no remaining pricing defects in authorised offline scope. Next action: owner's review of preview pricing and owner-controlled real workflow verification. Separate P1 backlog: PM/RPSA remaining setup and branch coordination; P2: Fine & Country discovery/Partner API (not implemented here). Optional improvement: show each order's price-list version in admin for easier fee reconciliation.
