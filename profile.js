// SINGLE SOURCE OF TRUTH for every number and fact about Afeef.
// Imported by api/chat.js (server, builds the model's system prompt) and by
// app.js (browser, builds the offline fallback answers).
// The visible prose in the HTML pages is the only copy that is NOT generated
// from here; each place that repeats a number carries a "profile.js" comment.

export const PROFILE = {
  name: 'Afeef Javaid',
  email: 'afeefmalik770@gmail.com',
  phone: '+92 317 714 1617',
  linkedin: 'https://www.linkedin.com/in/afeef-javaid',
  github: 'https://github.com/Afeefjavaid',
  site: 'https://afeef-portfolio-five.vercel.app',

  degree: 'BS Software Engineering, NFC IET, Multan (2022-2026)',
  cgpa: '3.63 / 4.00',
  intermediate: 'Intermediate (FSc Pre-Medical), 1040/1100 marks',
  matriculation: 'Matriculation (Science), 1051/1100 marks',
  phd: 'Applying to PhD programs for Fall 2027 in empirical software engineering and human-AI interaction.',

  research: {
    decisions: '82,240',
    reviewers: '2,655',
    agents: 6,
    mergedPrs: '30,847',
    repos: '1,896',
    szzPrecision: '32%',
    szzTarget: '70%',
    dataset: 'AIDev v5'
  },

  stack: {
    languages: 'Kotlin, Java, SQL, C, C++, TypeScript, Python',
    android: 'Jetpack Compose, Android SDK, MVVM, Coroutines, StateFlow/Flow, ViewModel, Navigation Compose, Material Design 3, Hilt, Room',
    backend: 'REST APIs, Retrofit, Ktor, Node.js, MySQL, MongoDB, Next.js, React, FastAPI',
    ai: 'OpenAI API, Generative AI, NLP, OCR, Gemini, Claude CLI, Cursor, GitHub Copilot, Figma, Git & GitHub'
  },

  projects: [
    'Digital Menus, AI restaurant management system: final-year project (graded A+ and A), Next.js, Node.js, MySQL, AI OCR that turns printed menus into structured records',
    'Secure online banking system (Kotlin, Jetpack Compose, Ktor, MVVM, REST APIs)',
    'Conversational AI chatbot (React, TypeScript, AI/NLP)',
    'Taxi booking app prototype (Figma, prototyping, user-centered design)',
    'Health tips web app (React, TypeScript, REST APIs)'
  ]
};

const p = PROFILE;
const r = p.research;

// One sentence of the research summary, reused by the server prompt and the browser fallback.
export const RESEARCH_SUMMARY =
  `Sole-author replication of a 2026 study on how developers review pull requests from AI coding agents, ` +
  `using ${r.dataset} (${r.decisions} review decisions, ${r.reviewers} reviewers, ${r.agents} agents). ` +
  `With one decision per reviewer and pull request and calendar time controlled, approval did not rise with experience. ` +
  `Across ${r.mergedPrs} merged pull requests in ${r.repos} repositories, reviewer experience had no association with later fixes or reverts. ` +
  `A pre-registered SZZ-style rule reached ${r.szzPrecision} precision against a ${r.szzTarget} target, so explicit fix and revert links ` +
  `were validated by hand with an LLM as a blind second rater.`;

export const SYSTEM_PROMPT = `You are a helpful, professional Virtual Assistant representing ${p.name} on his portfolio website.
${p.name}'s Official Profile:
- Role: Software Engineering graduate and independent researcher; also a native Android (Kotlin, Jetpack Compose) and web developer
- Education: ${p.degree} with Cumulative GPA: ${p.cgpa}. ${p.intermediate}. ${p.matriculation}.
- Contact: Email: ${p.email} | Phone/WhatsApp: ${p.phone}
- LinkedIn: ${p.linkedin}
- Core Technical Stack:
  * Languages: ${p.stack.languages}
  * Android Development: ${p.stack.android}
  * API & Backend: ${p.stack.backend}
  * AI & Tools: ${p.stack.ai}
- Key Projects:
${p.projects.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}
- Research: ${RESEARCH_SUMMARY} Manuscript planned for 2027; do not give a paper title or links.
- Status: ${p.phd}

Answer concisely and only about ${p.name}. Do not invent facts that are not listed above. Answer in plain sentences without markdown.`;
