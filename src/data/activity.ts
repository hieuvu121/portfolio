// Data for Activity Monitor. Everything here is SAMPLE data for now (sample: true
// shows a "Sample data" badge in the app). Later a fetch script can write real
// numbers in the same shape and set sample to false.

export interface Repo { name: string; language: string; commits: number; stars: number; updated: string }
export interface Submission {
  title: string;
  /** leetcode.com/problems/<slug>/ */
  slug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  status: 'Accepted' | 'Wrong Answer' | 'Time Limit';
  language: string;
  when: string;
}

export interface Activity {
  sample: boolean;
  updated: string;
  github: {
    user: string;
    repos: Repo[];
    /** Contributions per day for the last 371 days, oldest first. */
    calendar: number[];
    languages: { name: string; share: number }[];
  };
  leetcode: {
    user: string;
    solved: { easy: number; medium: number; hard: number };
    total: { easy: number; medium: number; hard: number };
    ranking: number;
    acceptance: number;
    streak: number;
    recent: Submission[];
    /** Submissions per day for the last 371 days, oldest first. */
    calendar: number[];
  };
}

// Deterministic pseudo-random numbers so the sample looks the same on every visit.
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
function sampleCalendar(seed: number, busy: number): number[] {
  const rnd = seeded(seed);
  return Array.from({ length: 371 }, (_, i) => {
    const weekday = i % 7 !== 0 && i % 7 !== 6;
    const roll = rnd();
    if (roll > busy + (weekday ? 0.15 : 0)) return 0;
    return 1 + Math.floor(rnd() * (weekday ? 9 : 4));
  });
}

export const ACTIVITY: Activity = {
  sample: true,
  updated: 'Dec 2026',
  github: {
    user: 'hieuvu121',
    repos: [
      { name: 'expenshie-docs', language: 'Markdown', commits: 64, stars: 0, updated: '2 days ago' },
      { name: 'expenshie-expense-service', language: 'Java', commits: 182, stars: 0, updated: '5 days ago' },
      { name: 'expenshie-api-gateway', language: 'Java', commits: 73, stars: 0, updated: '1 week ago' },
      { name: 'ragPullRequest', language: 'Python', commits: 141, stars: 0, updated: '3 weeks ago' },
      { name: 'HackTheGong', language: 'TypeScript', commits: 96, stars: 0, updated: '1 month ago' },
      { name: 'expenshie-frontend', language: 'TypeScript', commits: 118, stars: 0, updated: '1 month ago' },
      { name: 'ParkingSystem', language: 'Java', commits: 37, stars: 1, updated: '4 months ago' },
      { name: 'carSimulationGame', language: 'Python', commits: 29, stars: 1, updated: '6 months ago' },
    ],
    calendar: sampleCalendar(121, 0.55),
    languages: [
      { name: 'Java', share: 41 },
      { name: 'TypeScript', share: 27 },
      { name: 'Python', share: 21 },
      { name: 'JavaScript', share: 6 },
      { name: 'Other', share: 5 },
    ],
  },
  leetcode: {
    user: '',
    solved: { easy: 112, medium: 146, hard: 24 },
    total: { easy: 880, medium: 1840, hard: 830 },
    ranking: 184_302,
    acceptance: 63.4,
    streak: 17,
    recent: [
      { title: 'LRU Cache', slug: 'lru-cache', difficulty: 'Medium', status: 'Accepted', language: 'Java', when: '2 hours ago' },
      { title: 'Merge k Sorted Lists', slug: 'merge-k-sorted-lists', difficulty: 'Hard', status: 'Accepted', language: 'Java', when: 'yesterday' },
      { title: 'Course Schedule', slug: 'course-schedule', difficulty: 'Medium', status: 'Accepted', language: 'Python', when: 'yesterday' },
      { title: 'Longest Substring Without Repeating Characters', slug: 'longest-substring-without-repeating-characters', difficulty: 'Medium', status: 'Wrong Answer', language: 'Java', when: '2 days ago' },
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', status: 'Accepted', language: 'TypeScript', when: '3 days ago' },
      { title: 'Trapping Rain Water', slug: 'trapping-rain-water', difficulty: 'Hard', status: 'Time Limit', language: 'Python', when: '4 days ago' },
      { title: 'Number of Islands', slug: 'number-of-islands', difficulty: 'Medium', status: 'Accepted', language: 'Java', when: '5 days ago' },
      { title: 'Valid Parentheses', slug: 'valid-parentheses', difficulty: 'Easy', status: 'Accepted', language: 'Java', when: '1 week ago' },
    ],
    calendar: sampleCalendar(77, 0.4),
  },
};
