// Vercel serverless function: receives contact-form submissions.
// Messages are logged to Vercel > Logs. To forward them to your inbox,
// integrate an email service (Resend, SendGrid, etc.) — see the TODO below.

const PER_IP_PER_MINUTE = 3;
const submissions = new Map();

function isLimited(ip) {
  const now = Date.now();
  const recent = (submissions.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= PER_IP_PER_MINUTE) { submissions.set(ip, recent); return true; }
  recent.push(now);
  submissions.set(ip, recent);
  if (submissions.size > 1000) for (const [k, v] of submissions) if (!v.some(t => now - t < 60_000)) submissions.delete(k);
  return false;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }

  const { name, email, message } = req.body || {};
  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: 'Message too long (max 2000 characters).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const ip = req.headers['x-real-ip'] || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'unknown';
  if (isLimited(ip)) { res.setHeader('Retry-After', '60'); return res.status(429).json({ error: 'Too many submissions. Please wait a minute.' }); }

  // Logged in Vercel > Logs so you can read messages from the dashboard.
  console.log('CONTACT_FORM', JSON.stringify({
    name: name.trim(),
    email: email.trim(),
    message: message.trim(),
    at: new Date().toISOString()
  }));

  // Forward messages to your inbox via Resend (free tier: 100 emails/day).
  // Set RESEND_API_KEY in Vercel > Settings > Environment Variables.
  // Sign up at https://resend.com to get your API key.
  if (!process.env.RESEND_API_KEY) {
    return res.status(200).json({ ok: true, emailed: false });
  }

  try {
    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Portfolio <onboarding@resend.dev>',
        to: process.env.CONTACT_TO_EMAIL || 'work23081@gmail.com',
        reply_to: email.trim(),
        subject: `Portfolio contact from ${name.trim()}`,
        text: `From: ${name.trim()} (${email.trim()})\n\n${message.trim()}`
      })
    });
    if (!emailRes.ok) {
      console.error('RESEND_ERROR', await emailRes.text());
      return res.status(502).json({ error: 'Email delivery failed. Please email me directly.' });
    }
  } catch (emailErr) {
    console.error('RESEND_ERROR', emailErr.message);
    return res.status(502).json({ error: 'Email delivery failed. Please email me directly.' });
  }

  return res.status(200).json({ ok: true, emailed: true });
}
