// Minimal self-hosted analytics: logs page views to Vercel > Logs.
// No cookies, no external scripts, no personal data.
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  console.log('PAGE_VIEW', req.query.p || '/', new Date().toISOString());
  return res.status(204).end();
}
