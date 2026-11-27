// Vercel serverless function: keeps the Gemini key on the server (set GEMINI_API_KEY in Vercel > Settings > Environment Variables).
// Optional: set GEMINI_MODEL to switch models without a code change (preview model names get retired).
import { SYSTEM_PROMPT } from '../profile.js';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';

// Gemini 3 models think before answering, and thinking tokens are charged against maxOutputTokens.
// A small cap plus default thinking returns an empty answer with finishReason MAX_TOKENS, so keep
// thinking at its lowest level and leave real room for the reply.
const MAX_OUTPUT_TOKENS = 1024;
const THINKING_LEVEL = 'low';

// Best-effort rate limit. State lives in one warm function instance, so it slows casual abuse and
// protects the free quota, but it is not a hard guarantee. For a strict limit use Vercel KV / Upstash Redis.
const PER_IP_PER_MINUTE = 6;
const ALL_VISITORS_PER_HOUR = 200;
const byIp = new Map();
let hourStart = Date.now(), hourCount = 0;

// Exported for api/chat.test.js. resetLimiter() lets each test start from a clean slate.
export function resetLimiter() {
  byIp.clear();
  hourStart = Date.now();
  hourCount = 0;
}

export function rateLimited(ip) {
  const now = Date.now();
  if (now - hourStart > 3_600_000) { hourStart = now; hourCount = 0; }
  if (hourCount >= ALL_VISITORS_PER_HOUR) return true;
  const recent = (byIp.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= PER_IP_PER_MINUTE) { byIp.set(ip, recent); return true; }
  recent.push(now);
  byIp.set(ip, recent);
  hourCount++;
  if (byIp.size > 5000) for (const [k, v] of byIp) if (!v.some(t => now - t < 60_000)) byIp.delete(k);
  return false;
}

// x-real-ip is set by the Vercel edge and cannot be supplied by the caller. x-forwarded-for can be
// influenced by the caller, so a spoofed first entry would otherwise hand out a fresh rate-limit bucket.
export function clientIp(req) {
  const raw = req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  return String(raw).split(',')[0].trim();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  // Trust boundary: the endpoint is public, so cap input and output to limit quota abuse.
  if (!message || message.length > 500) return res.status(400).json({ error: 'message must be 1-500 characters' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'assistant not configured' });

  if (rateLimited(clientIp(req))) { res.setHeader('Retry-After', '60'); return res.status(429).json({ error: 'too many requests' }); }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: message }] }],
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: { thinkingLevel: THINKING_LEVEL }
        }
      }),
      signal: ctrl.signal
    });
    if (!r.ok) { console.error('gemini error', r.status, await r.text().catch(() => '')); return res.status(502).json({ error: 'assistant unavailable' }); }
    const data = await r.json();
    const answer = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    if (!answer) {
      // Visible in Vercel > Logs. MAX_TOKENS here means thinking plus answer used the whole cap:
      // raise MAX_OUTPUT_TOKENS above, or keep THINKING_LEVEL at 'low'.
      console.error('empty answer, finishReason:', data.candidates?.[0]?.finishReason, 'blockReason:', data.promptFeedback?.blockReason);
      return res.status(502).json({ error: 'empty answer' });
    }
    return res.status(200).json({ answer });
  } catch (err) {
    console.error('chat failed', err?.name || err);
    return res.status(502).json({ error: 'assistant unavailable' });
  } finally {
    clearTimeout(timer);
  }
}
