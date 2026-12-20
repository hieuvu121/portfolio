// Your real details. Anything left as an empty string (or empty list) is simply not shown.
// Source: CV.pdf. Fields marked TODO are not in the CV and still need your words.

const BASE = import.meta.env.BASE_URL;

export interface Profile { name: string; title: string; photo: string }
export interface Contact {
  email: string; phone: string; linkedin: string; github: string;
  cv: string; location: string; status: string;
}
export interface Award { name: string; date: string; text: string; stack: string[]; repo: string }
export interface About {
  intro: string;
  education: { school: string; degree: string; period: string; location: string; notes: string[] };
  skills: Record<string, string[]>;
  awards: Award[];
}
/** Fields shared by every Experience and Project entry. */
interface EntryBase {
  id: string;
  period: string;
  stack: string[];
  about: string;
  why: string;
  did: string[];
  results: string[];
  learned: string;
}
export interface ExperienceEntry extends EntryBase { org: string; role: string; location: string }
export interface ProjectEntry extends EntryBase { name: string; repo: string; live: string }

export const PROFILE: Profile = {
  name: 'Harry Vu',
  title: 'Software Engineer',
  photo: '',        // e.g. `${BASE}photo.jpg` (put the file in public/)
};

export const CONTACT: Contact = {
  email: 'harryvu1211@gmail.com',
  phone: '',
  linkedin: 'https://www.linkedin.com/in/harry-vu-a6678334a',
  github: 'https://github.com/hieuvu121',
  cv: `${BASE}cv.pdf`,
  location: 'Wollongong, NSW · Australia',
  status: '',       // e.g. Open to opportunities
};

// The laptop's Notes window types this out the first time someone opens the laptop.
// Use \n for a new line. Leave empty to show just the blinking caret.
export const NOTES = {
  hello: '',        // TODO: your story, in your own voice
};

export const ABOUT: About = {
  intro: '',        // TODO: 2–3 sentences in your own voice
  education: {
    school: 'University of Wollongong',
    degree: 'Bachelor of Computer Science',
    period: 'Mar 2025 – Present',
    location: 'Wollongong, NSW',
    notes: ['WAM 88/100', 'Dean’s Merit List 2025 — top 5% of students by academic results'],
  },
  skills: {
    Languages: ['Java', 'Python', 'JavaScript', 'TypeScript', 'SQL', 'HTML/CSS'],
    Frameworks: ['Spring Boot', 'Spring Cloud', 'React', 'React Native', 'NestJS', 'FastAPI'],
    'Infrastructure & DevOps': ['Docker', 'GitHub Actions', 'AWS', 'Kafka', 'Redis', 'MySQL', 'PostgreSQL', 'Protobuf', 'Prometheus', 'Grafana'],
    'AI & Tools': ['LangChain', 'Spring AI', 'Qdrant', 'LLM Agents', 'Copilot', 'Claude', 'Cursor'],
  },
  awards: [
    {
      name: 'CycleSafe — Top 8, HackTheGong 2026',
      date: 'Sep 2026',
      text: 'Community-powered cycling safety app for Wollongong riders: compare routes by known hazards, report new obstacles and confirm fixes, turning local reports into route warnings before and during a ride.',
      stack: ['React Native', 'TypeScript'],
      repo: 'https://github.com/hieuvu121/HackTheGong',
    },
  ],
};

/* Every Experience and Project entry uses the same shape:
 *   about    – what it is / who it is for
 *   why      – why you did it (TODO: not in the CV)
 *   did      – what you did (from the CV bullets)
 *   results  – headline numbers, shown as highlight chips
 *   learned  – what you learned (TODO: not in the CV)
 */

export const EXPERIENCE: ExperienceEntry[] = [
  {
    id: 'lps-stock',
    org: 'LPs Stock',
    role: 'Backend Engineer Intern',
    period: 'Nov 2026 – Present',
    location: '',
    stack: ['Java', 'Spring Boot', 'Kafka', 'Redis', 'PostgreSQL'],
    about: 'Backend for a real-time stock platform.',
    why: '',
    did: [
      'Cut real-time socket payload by ~60% by switching JSON to Protobuf with hashed keys and integer prices.',
      'Split the core API from workers and added a Redis distributed semaphore capping concurrent jobs at 20, preventing cascading OOM failures during IPO traffic spikes.',
    ],
    results: ['~60% smaller socket payloads', 'Concurrent jobs capped at 20', 'No cascading OOM failures during IPO spikes'],
    learned: '',
  },
  {
    id: 'twinglobal',
    org: 'TwinGlobal',
    role: 'Software Engineer Intern',
    period: 'Oct 2026 – Present',
    location: 'Brisbane',
    stack: ['C#/.NET', 'PostgreSQL', 'React', 'TypeScript', 'AWS'],
    about: 'E-prescribing platform integrated with Australian health services.',
    why: '',
    did: [
      'Integrated PBS Online, eRx and HI Service into an e-prescribing platform with PRODA OAuth.',
      'Prevented duplicate PBS submissions with a filtered unique index allowing one open operation per prescription.',
      'Built a transactional outbox committing emails atomically with business data, sent by a rate-limited worker.',
      'Optimised audit-log queries on ~14M rows with a covering index and an indexed computed column.',
    ],
    results: ['No duplicate PBS submissions', 'Emails committed atomically with business data', 'Faster audit-log queries on ~14M rows'],
    learned: '',
  },
  {
    id: 'ipserlab',
    org: 'IpserLab',
    role: 'Software Engineer Intern',
    period: 'Aug 2026 – Nov 2026',
    location: 'USA · Remote',
    stack: ['Java', 'Spring Boot', 'PostgreSQL', 'React', 'TypeScript'],
    about: 'E-commerce product page, cart and checkout.',
    why: '',
    did: [
      'Prevented overselling under concurrent checkouts with atomic conditional stock updates and deadlock-safe lock ordering.',
      'Built a shared PricingService for the product page, cart and checkout, eliminating price mismatches; derived pricing makes each price change one write instead of one per variant.',
      'Delivered live price and image updates on every option change without a page reload, using debounced pricing calls to limit API load.',
      'Eliminated N+1 queries on the product page by loading attributes, variants and customizations with JOIN FETCH.',
    ],
    results: ['No overselling under concurrent checkout', '1 write per price change', 'N+1 queries removed'],
    learned: '',
  },
  {
    id: 'uow-research',
    org: 'University of Wollongong',
    role: 'Research Assistant',
    period: 'Jul 2026 – Present',
    location: 'Wollongong, NSW',
    stack: ['Python', 'Docker', 'LLM Agents', 'JavaParser'],
    about: 'Research on automatically repairing Java/Maven projects broken by dependency updates, using LLM agents.',
    why: '',
    did: [
      'Built a custom LLM agent loop repairing Java/Maven projects broken by dependency updates (BUMP: 571 updates, 153 projects) in Docker, auto-detecting cheating repairs.',
      'Building a taxonomy of behavioral errors in test-passing repairs, using runtime snapshots to catch them.',
    ],
    results: ['BUMP benchmark: 571 updates across 153 projects', 'Cheating repairs detected automatically'],
    learned: '',
  },
];

export const PROJECTS: ProjectEntry[] = [
  {
    id: 'expense',
    name: 'Shared Expense Management',
    period: 'Dec 2025 – Apr 2026',
    stack: ['Java', 'Spring Boot', 'Kafka', 'Redis', 'MySQL', 'Prometheus', 'Grafana'],
    repo: 'https://github.com/hieuvu121/expenshie-docs',
    live: '',
    about: 'A microservices platform for sharing and settling expenses.',
    why: '',
    did: [
      'Built a microservices expense platform with Spring Cloud Gateway and Apache Kafka, instrumented with Prometheus/Grafana, preventing cascading OOM failures under traffic spikes.',
      'Designed a saga with veto and compensation to replace in-place expense edits.',
      'Implemented two-tier caching (L1 in-process + Redis L2).',
      'Built automated GitHub Actions CI/CD pipelines.',
      'Integrated OpenAI via Spring AI to parse natural-language input into structured expense records.',
    ],
    results: ['~3,500 RPS under k6 load', 'Ledger corruption 50/50 → 0/50', '~17 cache ops/sec downstream', 'Broken builds caught in < 5 min'],
    learned: '',
  },
  {
    id: 'semantic-pr-review',
    name: 'Semantic Pull Request Review',
    period: 'May 2026 – Jul 2026',
    stack: ['Python', 'FastAPI', 'Redis', 'PostgreSQL', 'Qdrant', 'Celery'],
    repo: 'https://github.com/hieuvu121/ragPullRequest',
    live: '',
    about: 'Automated GitHub pull request reviews grounded in the codebase, design docs and PR history.',
    why: '',
    did: [
      'Designed an async codebase indexing pipeline with Celery and tree-sitter AST chunking, with incremental re-indexing on push.',
      'Implemented HyDE query expansion and cross-encoder reranking over multi-source vector search (Qdrant) across 3 collections: code chunks, ADR docs and PR history.',
      'Automated GitHub PR reviews: validated webhooks (HMAC-SHA256), authenticated via a GitHub App with RS256 JWT, posted inline comments via the GitHub API, and recorded feedback scores for reinforcement learning.',
    ],
    results: ['~70% less re-processing vs full re-index', '~35% better top-5 context relevance', 'Fewer hallucinated review comments'],
    learned: '',
  },
  {
    id: 'freshly',
    name: 'Freshly — Gemini hackathon',
    period: 'Jun 2026 – Present',
    stack: ['TypeScript', 'NestJS', 'PostgreSQL', 'React Native (Expo)'],
    repo: '',       // TODO: repo link?
    live: '',
    about: 'Pantry inventory with expiry tracking, AI recipe generation, weekly meal planning and nutrition logging.',
    why: '',
    did: [
      'Architected a full-stack TypeScript platform: NestJS API + React Native / Expo Router client.',
      'Integrated a Vision LLM for pantry detection and an LLM for recipe and meal generation.',
      'Designed and implemented infinite scroll with cursor-based (keyset) pagination.',
    ],
    results: ['Smooth scrolling for 100+ item lists'],
    learned: '',
  },
];

/* ------------------------------------------------------------------ laptop: Music */

export interface Track {
  title: string;
  artist: string;   // TODO: not on the Wrapped card
  /** Spotify song link (Share → Copy Song Link). Empty = no play button. */
  spotify: string;
}

export const MUSIC = {
  year: 2026,
  /** Your Wrapped share page (opens in a new tab; Spotify does not allow embedding it). */
  wrapped: 'https://www.spotify.com/vn-vi/wrapped-share/0795944b78d84f3197a4659409099123/',
  /** The share card image from that page, saved locally. */
  card: `${BASE}music/wrapped-2026.jpg`,
  artists: ['Daniel Caesar', 'SZA', 'Cigarettes After Sex', 'Shin Giwon Piano', 'keshi'], // TODO: full name of #4
  songs: [
    { title: 'Superpowers', artist: '', spotify: '' },
    { title: 'Crybaby', artist: '', spotify: '' },
    { title: 'Who Knows', artist: '', spotify: '' },
    { title: 'Always', artist: '', spotify: '' },
    { title: 'Open Arms', artist: '', spotify: '' },
  ] as Track[],
};

/* ------------------------------------------------------------------ laptop: Photos */

export interface Photo {
  /** Image path, e.g. `${BASE}photos/hike.jpg` (put files in public/photos/). */
  src: string;
  caption: string;
  date: string;
  place: string;
  /** Album name, e.g. "Basketball", "Travel". */
  album: string;
}

export const PHOTOS: Photo[] = []; // TODO: add your photos
