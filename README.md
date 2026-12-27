# Cyber Sahara

Cyber Sahara is an independent project to help people in India organise a response to suspected financial cyber fraud. Call **1930**, contact your bank through a trusted channel, and use the [National Cyber Crime Reporting Portal](https://cybercrime.gov.in/). The [RBI fraud advisory](https://rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=57244) also recommends reporting promptly and notifying the bank.

## The problem and our solution

After a suspicious payment, the facts may be scattered across receipts, messages and calls. Cyber Sahara turns those fragments into a timeline and an editable complaint while keeping urgent reporting options visible. The person reviewing the case decides which details to trust.

## Three-minute demonstration

[Try Cyber Sahara](https://saranshxgupta-oss.github.io/Cyber-Sahara/) · [Watch or download the MP4](https://raw.githubusercontent.com/saranshxgupta-oss/Cyber-Sahara/main/Cyber-Sahara.mp4) · [English subtitles](Cyber-Sahara.srt)

The public demo defaults to synthetic processing in the browser. To test live analysis, load the fictional example, select **Live Gemini**, continue and optionally attach [the fictional receipt](tests/demo-upi.png). The case and attachment go through the Vercel API to Gemini. Use fictional data only. If service is unavailable, select **Choose synthetic demo** and run again. Switching clears the attachment and retains typed details. At 02:00 in the video, Gemini reads MOCK58274 from the receipt while the entered reference ends in 75. The user checks the discrepancy and reruns the corrected case in synthetic mode.

## Quick demo

Open **Pages → Mode → Synthetic demo → Load fictional example** in a fresh session. Run the workflow and follow the ₹4,275 payment from the timeline to the editable complaint. Use Orbit to move between views. No key is required. Use the video to see the live workflow.

## Run locally

Install Node.js and npm, then run `npm ci` and `npm run dev`; open http://localhost:3000. Next.js requires Node 20.9 or later; the TypeScript tests use Node 24. Production: `npm run build` then `npm run start`.

## Implementation

- [Next.js and React interface](src/components/Workflow.tsx) manages the case in memory. Orbit and Pages provide direct navigation.
- [Server route](src/app/api/workflow/route.ts) validates requests and dispatches agent tool calls. The model can request case evaluation, gap detection, curated guidance, field updates and response preparation. The activity log shows the executed calls.
- [TypeScript workflow](src/lib/incidents/workflow.ts) checks conflicts and builds the timeline, action plan and draft. Existing values take priority over conflicting model suggestions.
- To reproduce the GitHub Pages build, run `node build-pages.mjs` after installing dependencies. It exports a static client to `.next-phase3-public/out` under the `/Cyber-Sahara` base path. Preserve the separate `demo/` video folder on publication. The hosted API accepts browser requests from the GitHub Pages origin. The API key stays on the server.

## How it works

Enter or correct the incident narrative and transaction details, then prepare or re-run the workflow. The page shows a case record, a chronological timeline, missing fields, payment-specific conflict checks, prioritised actions, official sources and an editable complaint. Unknown values remain visible. Copy and review the draft before reporting; re-running replaces draft edits. The workflow does not file a report, contact the bank, or save the case. Closing or refreshing the page loses it. Conflict detection is limited and may miss other discrepancies.

**Synthetic demo** is the default: deterministic rules process your own input, with no AI and no simulated tool calls. This is not a factual verification service. In the server version, the server receives the entered case when the workflow runs, including in demo mode.

**Live AI** supports Gemini and OpenAI through server-side tool-calling. The model may call tools to evaluate the case, identify gaps, retrieve curated official guidance, add facts to empty fields and prepare a response. Only actual executed tool calls appear in the activity log. The model chooses which tools to call. Existing fields are retained on conflict. The structured response, checklist, plan and draft use deterministic rules on the resulting case; AI observations and additions are unverified. The two providers are selected explicitly; there is no automatic fallback.

### Set up Gemini without billing

1. Sign in to [Google AI Studio API keys](https://aistudio.google.com/api-keys) with your own Google account. AI Studio may create a default project and key, or you can choose **Create API key** and select or create a project. Check that your project is eligible for the free tier in AI Studio.
2. Keep the project unbilled. Do **not** choose Set up billing, add a payment method, or select a paid-tier project. If free tier is unavailable or a payment method is required, stop: this app cannot verify your billing tier or guarantee zero charges. Google may change eligibility, limits and pricing.
3. Copy `.env.example` to `.env.local` in this directory. In a private editor, set `GEMINI_API_KEY=your_key_here` to your actual key. Do not paste it into chat or commit it; `.env.local` is ignored. Never use a `NEXT_PUBLIC_` variable. Leave `GEMINI_MODEL` blank to use `gemini-3.5-flash-lite` or set it to a compatible model after checking its current pricing and availability.
4. Restart `npm run dev`, select **Live AI — Gemini**, and test with fictional data and a redacted screenshot. Review actual tool calls and unverified observations. The free tier has quota/rate limits; a 429 response does not trigger a paid fallback. See [model capabilities](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite), [pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) and [rate limits](https://aistudio.google.com/docs/rate-limits).

**Privacy:** Google states that free-tier content may be used to improve its products. Live mode sends the case and screenshot to the selected provider; provider terms and retention apply. Prefer fictional test cases and omit personal, financial and other sensitive details. Never enter or upload passwords, OTPs, PINs or CVVs. Use only redacted PNG, JPEG or WebP images under 3 MB. Gemini passed a live browser test with the fictional receipt in tests/demo-upi.png. OpenAI remains unverified live.

OpenAI remains available: configure `OPENAI_API_KEY`, optionally `OPENAI_MODEL` (default `gpt-4o-mini`), and select **Live AI — OpenAI**. OpenAI may incur charges. Do not configure or select it for a zero-cost project unless its pricing is acceptable.

## Demo scenarios

Use Add payment for separate transfers (up to ten total) and Add event for calls, messages or reports (up to twenty). Top-level case fields describe payment 1. The API accepts further payment rows in `caseData.transactions` and dated notes in `caseData.events` with event, date and time fields. Unknown dates appear last. Enter notes with explicit labels such as “UTR: ABC123” and “Recipient: Demo Shop”. Numeric ISO and day-first dates, amounts, references and recipients are compared within each payment. Shared references across payments are flagged. Free text can be ambiguous. Review differences before using the draft.

Select Gemini, attach one fictional receipt for payment 1 using the file picker, and check the attached filename before running. Try tests/refund.jpg with a refund scam and a second transfer, or tests/investment.jpg with a guaranteed-return offer in a fresh form. Check the case and expand each activity entry for details. Live Gemini passed both scenarios. The AI can vary between runs.

## Checks

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Tests cover unknowns, corrections, conflicts, tool dispatch, provider selection, mocked image/tool exchanges, invalid inputs and failure handling. They do not verify real provider behavior or screenshot recognition. `NEXT_DIST_DIR` may be set to a different build directory if `.next` is locked; use the same value for build and start.
