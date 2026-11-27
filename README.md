# Afeef Javaid — portfolio

Static multi-page site (five HTML pages, one shared stylesheet, one shared script) plus a single
Vercel serverless function that answers visitor questions with the Gemini API.

## Layout

| File | What it is |
|---|---|
| `index.html`, `research.html`, `projects.html`, `about.html`, `contact.html` | The pages. Plain HTML, no build step. |
| `styles.css` | All styling (including light/dark themes, proof strip, thumbnails, contact form). |
| `theme.js` | Applies saved light/dark theme before paint to prevent flash. |
| `app.js` | Dark-mode toggle, page-view beacon, email-copy, contact form, and "Ask about my work" assistant. |
| `profile.js` | **Single source of truth** for the facts and numbers. Used by `api/chat.js` (the model's system prompt) and by `app.js` (offline answers). |
| `api/chat.js` | Vercel serverless function. Keeps the Gemini key server-side, rate limits, and calls the model. |
| `api/contact.js` | Vercel serverless function for the contact form (logs submissions; optional Resend email forwarding). |
| `api/pageview.js` | Minimal cookieless page-view beacon logged to Vercel Logs. |
| `api/chat.test.js` | Tests for the rate limiter. |
| `vercel.json` | Security headers, caching, clean URLs. |

## Changing a fact

Numbers appear in two kinds of place:

1. `profile.js` — feeds both the assistant's system prompt and the offline answers. Change here first.
2. The visible prose in the HTML pages. Each spot that repeats a number carries a
   `mirrored in profile.js` comment. Change both, or the page and the assistant will disagree.

## Running

There is nothing to build. To check locally:

```
npm test          # runs the rate-limiter tests
npx vercel dev    # serves the pages and the function together
```

## Deploying

Push to the connected Vercel project. Set one environment variable:

- `GEMINI_API_KEY` — required. Without it `/api/chat` answers 503 and the page falls back to its
  offline summaries.
- `GEMINI_MODEL` — optional, defaults to `gemini-3-flash-preview`. Preview model names get retired,
  so this lets you switch without a code change.

If the assistant returns nothing, check **Vercel → Logs** for `finishReason: MAX_TOKENS`: that means
thinking plus answer used the whole token cap. Raise `MAX_OUTPUT_TOKENS` in `api/chat.js`.
