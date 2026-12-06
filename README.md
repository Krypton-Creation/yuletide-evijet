# Evijet Academy: Trade the Festive Market Smarter

Landing page and step by step registration for the Evijet 5-day exclusive online live trading and training (starts Monday 14 December 2026, $50 access fee).
Deploys to its own Railway service.

## Stack

Vite, React, TypeScript, Tailwind. Nothing else. No router, no UI library, no icon pack.

## Where things live

- `src/config.ts`: every word of copy, the event details, the three registration questions and the legal text. Change the event here only.
- `src/components/RegistrationForm.tsx`: the two step form, anti spam checks and submit flow.
- `src/lib/`: phone normalisation, webhook call, Meta Pixel Lead.
- `scripts/prerender.mjs`: renders the page to static HTML at build time, inlines the CSS, writes `privacy.html` and `terms.html`.
- `server.mjs`: zero dependency Node server for Railway. Serves `/privacy` and `/terms` first, then real files, then the SPA fallback. Brotli and gzip.

## Build variables

Set as Railway service variables (they are read at build time), or in `.env.local` for local work. See `.env.example`.

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_N8N_WEBHOOK_URL` | Yes | https only (http allowed for localhost). Build fails if missing or empty. |
| `VITE_WHATSAPP_GROUP_URL` | Yes | WhatsApp group invite link for qualified registrations. Build fails if missing or empty. |
| `VITE_META_PIXEL_ID` | No | Digits only. Without it the pixel is left out and the build prints a warning. |

## Commands

```
npm install
npm run typecheck
npm run build      # type check, client build, server render, prerender
npm start          # serves dist on $PORT
```

Railway: build command `npm run build`, start command `npm start`.

## Webhook contract

The page POSTs JSON to `VITE_N8N_WEBHOOK_URL`:

```json
{
  "source": "evijet-festive-training",
  "submission_id": "uuid, stable across retries of the same form",
  "submitted_at": "ISO timestamp",
  "event": { "name": "...", "date": "2026-12-14", "venue": "Online, live" },
  "full_name": "Ada Okoro",
  "email": "ada@example.com",
  "phone": "+2348031234567",
  "consent": true,
  "answers": {
    "trading_experience": "under_1_year | 1_to_4_years | 5_plus_years",
    "festive_strategy": "free text, up to 300 characters",
    "ready_to_pay_fee": "yes | no"
  },
  "answers_text": [{ "question": "...", "answer": "..." }],
  "page_url": "...",
  "referrer": "...",
  "tracking": { "utm_source": "...", "fbclid": "..." },
  "fbp": "_fbp cookie if present",
  "fbc": "_fbc cookie if present"
}
```

n8n must answer with a 2xx and a JSON body: `{ "qualified": true }` or `{ "qualified": false }`.
A single item array, or the strings "true" and "false", are also accepted.

- `qualified: true`: the Meta Pixel `Lead` fires (eventID = `submission_id`, so it can be deduplicated with the Conversions API), then the page redirects to `VITE_WHATSAPP_GROUP_URL` (the WhatsApp group).
- `qualified: false`: the thank you panel is shown. No links, no redirect.
- Anything else (non 2xx, no body, no `qualified` field, network error, or no answer within 15 seconds): a retry message is shown and the person can submit again with their answers intact.

The webhook must allow CORS from the page origin (POST with `Content-Type: application/json`, so a preflight OPTIONS request is sent first).

All scoring happens in n8n. The browser never scores or labels answers.

## Anti spam

- Honeypot field named `qx_ref_zeta`, placed off screen, `tabindex=-1`, `autocomplete=off`.
- Submissions less than 5 seconds after the form becomes interactive are dropped.
- Both cases show the neutral thank you panel and nothing is sent to the webhook.
