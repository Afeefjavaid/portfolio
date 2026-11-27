// Shared browser script for every page. Loaded as a module, so it runs after the HTML is parsed.
import { PROFILE, RESEARCH_SUMMARY } from './profile.js';

/* ---------- dark-mode toggle ---------- */
const toggle = document.querySelector('.theme-toggle');
if (toggle) {
  const apply = theme => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#1A1D23' : '#FAFAF8';
  };
  toggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme')
      || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    apply(current === 'dark' ? 'light' : 'dark');
  });
}

/* ---------- simple page-view beacon (self-hosted analytics) ---------- */
// Logged in Vercel > Logs. No cookies, no external scripts, no tracking.
if (navigator.sendBeacon) {
  navigator.sendBeacon('/api/pageview?p=' + encodeURIComponent(location.pathname));
}

/* ---------- smooth scroll-reveal animations ---------- */
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('anim');
  const targets = document.querySelectorAll('section, .cards li, .projects li, .timeline li, .findings li');
  const io = new IntersectionObserver((entries, obs) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      obs.unobserve(entry.target);
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
  targets.forEach((el, i) => {
    el.classList.add('reveal');
    if (el.matches('li')) el.style.transitionDelay = `${Math.min((i % 6) * 45, 225)}ms`;
    io.observe(el);
  });
}

/* ---------- copy the email address when a mailto link is clicked ---------- */
// mailto does nothing on computers without a mail app, so also copy the address and say so.
let copyTimer;
document.querySelectorAll('[data-copy]').forEach(a => a.addEventListener('click', () => {
  navigator.clipboard?.writeText(a.dataset.copy).then(() => {
    const note = a.closest('.intro, .body')?.querySelector('.copied');
    if (!note) return;
    note.textContent = `Email address copied: ${a.dataset.copy}. If no email app opened, paste it into your email.`;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { note.textContent = ''; }, 6000);
  }).catch(() => {});
}));

/* ---------- the "Ask about my work" assistant (contact page only) ---------- */
const form = document.getElementById('ask-form');
if (form) {
  // Canned answers, used only when /api/chat is not deployed or is failing.
  // The facts come from profile.js, the same file the server prompt is built from.
  const FALLBACK = [
    [/research|study|find|paper|review|agent|replicat/i, RESEARCH_SUMMARY],
    [/gpa|cgpa|grade|education|degree|university|nfc/i, `${PROFILE.degree}, CGPA ${PROFILE.cgpa}.`],
    [/phd|apply|lab|fall|program/i, PROFILE.phd],
    [/project|build|app|menu|bank|chatbot/i, PROFILE.projects.join(' ')],
    [/android|kotlin|compose|skill|stack|language|tech/i,
      `Android: ${PROFILE.stack.android}. Web and back end: ${PROFILE.stack.backend}. Languages: ${PROFILE.stack.languages}.`],
    [/contact|email|phone|reach|whatsapp/i, `Email ${PROFILE.email}, or ${PROFILE.phone} (also WhatsApp).`]
  ];
  const fallback = q =>
    (FALLBACK.find(([re]) => re.test(q)) ||
      [, `I can answer questions about my research, projects, skills and education. For anything else, email ${PROFILE.email}.`])[1];

  const out = document.getElementById('answer');

  // Shows an answer, and says plainly when it came from the offline list instead of the assistant.
  const show = (text, offline = false) => {
    out.textContent = text;
    if (!offline) return;
    const note = document.createElement('span');
    note.className = 'source';
    note.textContent = 'The live assistant is unavailable right now, so this answer comes from a short offline summary. Email me for anything important.';
    out.append(note);
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const q = e.target.q.value.trim();
    const btn = e.target.querySelector('button');
    if (!q) return;
    btn.disabled = true;
    out.textContent = 'Thinking…';
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q }),
        signal: AbortSignal.timeout(12000)
      });
      if (r.status === 429) {
        show('That is a lot of questions in a short time. Please wait a minute and try again, or email me.');
        return;
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const { answer } = await r.json();
      if (!answer) throw new Error('empty answer');
      // The model is asked for plain sentences, but strip stray markdown markers if any slip through.
      show(answer.replace(/[*_`#]/g, ''));
    } catch (err) {
      // Logged so a real outage or a bug in this handler is visible in the browser console,
      // instead of being hidden behind a canned answer.
      console.error('assistant request failed:', err);
      show(fallback(q), true);
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------- contact form (contact page only) ---------- */
const contactForm = document.getElementById('contact-form');
if (contactForm) {
  contactForm.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = contactForm.querySelector('button[type="submit"]');
    const status = contactForm.querySelector('.form-status');
    const data = Object.fromEntries(new FormData(contactForm));
    if (!data.name?.trim() || !data.email?.trim() || !data.message?.trim()) return;
    btn.disabled = true;
    status.textContent = 'Sending…';
    status.className = 'form-status';
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(10000)
      });
      if (r.ok) {
        const resData = await r.json().catch(() => ({}));
        if (resData.emailed === false) {
          const subject = encodeURIComponent(`Portfolio message from ${data.name.trim()}`);
          const body = encodeURIComponent(`From: ${data.name.trim()} (${data.email.trim()})\n\n${data.message.trim()}`);
          const mailto = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
          status.textContent = 'Opening your email app to send this message… ';
          const a = document.createElement('a');
          a.href = mailto;
          a.textContent = `Or email ${PROFILE.email}`;
          status.append(a);
          status.className = 'form-status success';
          location.href = mailto;
        } else {
          status.textContent = 'Message sent! I will reply within a day or two.';
          status.className = 'form-status success';
          contactForm.reset();
        }
      } else if (r.status === 404 || r.status === 405) {
        const subject = encodeURIComponent(`Portfolio message from ${data.name.trim()}`);
        const body = encodeURIComponent(`From: ${data.name.trim()} (${data.email.trim()})\n\n${data.message.trim()}`);
        const mailto = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
        status.textContent = 'Opening your email app to send this message… ';
        const a = document.createElement('a');
        a.href = mailto;
        a.textContent = `Or email ${PROFILE.email}`;
        status.append(a);
        status.className = 'form-status success';
        location.href = mailto;
      } else {
        const { error } = await r.json().catch(() => ({}));
        status.textContent = error || 'Something went wrong. Please email me instead.';
        status.className = 'form-status error';
      }
    } catch {
      status.textContent = 'Could not send. Please email me instead at ' + PROFILE.email;
      status.className = 'form-status error';
    } finally {
      btn.disabled = false;
    }
  });
}
