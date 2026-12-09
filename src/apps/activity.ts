// Activity Monitor, re-imagined: the "processes" are GitHub repositories and
// LeetCode submissions, and the bottom panel shows activity like the CPU / Memory
// graphs. Data comes from src/data/activity.ts (sample data for now).
import { playSound } from '../sound';
import { esc } from '../html';
import { ACTIVITY, type Repo, type Submission } from '../data/activity';
import { makeWindow, type Rect } from './window';
import './activity.css';

type Tab = 'github' | 'leetcode';

interface Column<T> {
  key: string;
  label: string;
  num?: boolean;
  cell(row: T): string;
  sort(row: T): string | number;
}

const LANG_COLORS: Record<string, string> = {
  Java: '#B07219', TypeScript: '#3178C6', Python: '#3572A5', JavaScript: '#F1E05A',
  HTML: '#E34C26', Shell: '#89E051', Markdown: '#8E8E93', Other: '#6E6E73',
};
const DIFF_CLASS: Record<Submission['difficulty'], string> = { Easy: 'am-easy', Medium: 'am-medium', Hard: 'am-hard' };
const dot = (color: string): string => `<i class="am-dot" style="background:${color}"></i>`;

const REPO_COLUMNS: Column<Repo>[] = [
  { key: 'name', label: 'Repository', cell: (r) => `<span class="am-proc">${esc(r.name)}</span>`, sort: (r) => r.name.toLowerCase() },
  { key: 'language', label: 'Language', cell: (r) => `${dot(LANG_COLORS[r.language] ?? '#8E8E93')}${esc(r.language)}`, sort: (r) => r.language },
  { key: 'commits', label: 'Commits', num: true, cell: (r) => String(r.commits), sort: (r) => r.commits },
  { key: 'stars', label: 'Stars', num: true, cell: (r) => String(r.stars), sort: (r) => r.stars },
  { key: 'updated', label: 'Last Push', cell: (r) => esc(r.updated), sort: (r) => ACTIVITY.github.repos.indexOf(r) },
];

const SUB_COLUMNS: Column<Submission>[] = [
  { key: 'title', label: 'Problem', cell: (s) => `<span class="am-proc">${esc(s.title)}</span>`, sort: (s) => s.title.toLowerCase() },
  { key: 'difficulty', label: 'Difficulty', cell: (s) => `<span class="${DIFF_CLASS[s.difficulty]}">${s.difficulty}</span>`, sort: (s) => ['Easy', 'Medium', 'Hard'].indexOf(s.difficulty) },
  { key: 'status', label: 'Status', cell: (s) => `<span class="${s.status === 'Accepted' ? 'am-ok' : 'am-bad'}">${s.status}</span>`, sort: (s) => s.status },
  { key: 'language', label: 'Language', cell: (s) => esc(s.language), sort: (s) => s.language },
  { key: 'when', label: 'Submitted', cell: (s) => esc(s.when), sort: (s) => ACTIVITY.leetcode.recent.indexOf(s) },
];

/* ------------------------------------------------------------------ panels */

function streaks(calendar: number[]): { current: number; longest: number; total: number } {
  let current = 0;
  let longest = 0;
  let run = 0;
  for (const n of calendar) {
    run = n > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  for (let i = calendar.length - 1; i >= 0 && (calendar[i] ?? 0) > 0; i--) current++;
  return { current, longest, total: calendar.reduce((a, b) => a + b, 0) };
}

function heatmap(calendar: number[], tone: 'green' | 'amber'): string {
  const level = (n: number): number => (n === 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4);
  const now = new Date();
  const months: string[] = [];
  for (let w = 0; w < Math.ceil(calendar.length / 7); w++) {
    const d = new Date(now);
    d.setDate(now.getDate() - (calendar.length - 1 - w * 7));
    months.push(d.getDate() <= 7 ? d.toLocaleString('en-US', { month: 'short' }) : '');
  }
  return `
    <div class="am-heat ${tone}">
      <div class="am-months">${months.map((m) => `<span>${m}</span>`).join('')}</div>
      <div class="am-cells">${calendar.map((n) => `<i class="l${level(n)}" title="${n} on this day"></i>`).join('')}</div>
      <div class="am-legend">Less ${[0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join('')} More</div>
    </div>`;
}

const stat = (label: string, value: string): string => `<div class="am-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;

function githubPanel(): string {
  const g = ACTIVITY.github;
  const s = streaks(g.calendar);
  return `
    <div class="am-graph">
      <p class="am-cap">CONTRIBUTIONS · LAST 12 MONTHS</p>
      ${heatmap(g.calendar, 'green')}
      <p class="am-cap">LANGUAGES</p>
      <div class="am-langbar">${g.languages.map((l) => `<i style="width:${l.share}%;background:${LANG_COLORS[l.name] ?? '#6E6E73'}" title="${esc(l.name)} ${l.share}%"></i>`).join('')}</div>
      <div class="am-langs">${g.languages.map((l) => `<span>${dot(LANG_COLORS[l.name] ?? '#6E6E73')}${esc(l.name)} <em>${l.share}%</em></span>`).join('')}</div>
    </div>
    <div class="am-stats">
      ${stat('Contributions', s.total.toLocaleString('en-US'))}
      ${stat('Current streak', `${s.current} days`)}
      ${stat('Longest streak', `${s.longest} days`)}
      ${stat('Repositories', String(g.repos.length))}
    </div>`;
}

function ring(solved: number, total: number): string {
  const r = 46;
  const c = 2 * Math.PI * r;
  const share = total ? solved / total : 0;
  return `
    <svg class="am-ring" viewBox="0 0 110 110" aria-hidden="true">
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="#3A3A3D" stroke-width="9"/>
      <circle cx="55" cy="55" r="${r}" fill="none" stroke="#FFA116" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${(c * share).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 55 55)"/>
      <text x="55" y="53" text-anchor="middle" class="am-ring-n">${solved}</text>
      <text x="55" y="70" text-anchor="middle" class="am-ring-l">solved</text>
    </svg>`;
}

function leetcodePanel(): string {
  const l = ACTIVITY.leetcode;
  const solved = l.solved.easy + l.solved.medium + l.solved.hard;
  const total = l.total.easy + l.total.medium + l.total.hard;
  const bar = (label: string, n: number, of: number, cls: string): string => `
    <div class="am-bar ${cls}">
      <div class="am-bar-top"><span>${label}</span><b>${n}<em>/${of}</em></b></div>
      <div class="am-bar-track"><i style="width:${((n / of) * 100).toFixed(1)}%"></i></div>
    </div>`;
  return `
    <div class="am-solved">
      ${ring(solved, total)}
      <div class="am-bars">
        ${bar('Easy', l.solved.easy, l.total.easy, 'am-easy')}
        ${bar('Medium', l.solved.medium, l.total.medium, 'am-medium')}
        ${bar('Hard', l.solved.hard, l.total.hard, 'am-hard')}
      </div>
    </div>
    <div class="am-graph">
      <p class="am-cap">SUBMISSIONS · LAST 12 MONTHS</p>
      ${heatmap(l.calendar, 'amber')}
    </div>
    <div class="am-stats">
      ${stat('Acceptance', `${l.acceptance}%`)}
      ${stat('Ranking', l.ranking.toLocaleString('en-US'))}
      ${stat('Streak', `${l.streak} days`)}
    </div>`;
}

/* ------------------------------------------------------------------ window */

export function buildActivity(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'activity', title: 'Activity Monitor', rect, className: 'dark amwin' });
  const bar = win.querySelector<HTMLElement>('.mbar')!;
  bar.insertAdjacentHTML('beforeend', `
    <span class="tb am-tabs" role="tablist">
      <button type="button" data-tab="github" role="tab">GitHub</button>
      <button type="button" data-tab="leetcode" role="tab">LeetCode</button>
    </span>
    ${ACTIVITY.sample ? '<span class="tb am-sample" title="Placeholder numbers until the real stats are connected">Sample data</span>' : ''}
    <span class="tb am-search"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 10.5l3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input type="search" placeholder="Search" aria-label="Search"></span>`);
  win.insertAdjacentHTML('beforeend', `
    <div class="am-table" tabindex="0"></div>
    <div class="am-panel"></div>`);

  const table = win.querySelector<HTMLElement>('.am-table')!;
  const panel = win.querySelector<HTMLElement>('.am-panel')!;
  const search = win.querySelector<HTMLInputElement>('.am-search input')!;
  let tab: Tab = 'github';
  const sortBy: Record<Tab, { key: string; dir: 1 | -1 }> = {
    github: { key: 'updated', dir: 1 },
    leetcode: { key: 'when', dir: 1 },
  };

  function renderTable<T>(rows: T[], columns: Column<T>[], name: (r: T) => string, href: (r: T) => string): void {
    const q = search.value.trim().toLowerCase();
    const s = sortBy[tab];
    const col = columns.find((c) => c.key === s.key) ?? columns[0]!;
    const list = rows.filter((r) => name(r).toLowerCase().includes(q))
      .sort((a, b) => {
        const x = col.sort(a);
        const y = col.sort(b);
        return (x < y ? -1 : x > y ? 1 : 0) * s.dir;
      });
    const tpl = `--tpl:minmax(0,2.6fr) repeat(${columns.length - 1}, minmax(0,1fr))`;
    table.innerHTML = `
      <div class="am-row am-head" style="${tpl}">
        ${columns.map((c) => `<button type="button" data-sort="${c.key}" class="${c.num ? 'num' : ''}${c.key === s.key ? ' on' : ''}">${c.label}${c.key === s.key ? `<i>${s.dir === 1 ? '▾' : '▴'}</i>` : ''}</button>`).join('')}
      </div>
      ${list.map((r) => `
        <div class="am-row" style="${tpl}" data-href="${esc(href(r))}">
          ${columns.map((c) => `<span class="${c.num ? 'num' : ''}">${c.cell(r)}</span>`).join('')}
        </div>`).join('') || '<p class="am-none">No matches</p>'}`;
  }

  function render(): void {
    win.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    });
    if (tab === 'github') {
      const user = ACTIVITY.github.user;
      renderTable(ACTIVITY.github.repos, REPO_COLUMNS, (r) => r.name, (r) => `https://github.com/${user}/${r.name}`);
      panel.innerHTML = githubPanel();
    } else {
      renderTable(ACTIVITY.leetcode.recent, SUB_COLUMNS, (s) => s.title, (s) => `https://leetcode.com/problems/${s.slug}/`);
      panel.innerHTML = leetcodePanel();
    }
    panel.className = `am-panel ${tab}`;
  }

  win.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.dataset.tab === tab) return;
    playSound('tick');
    tab = b.dataset.tab as Tab;
    render();
  }));
  search.addEventListener('input', render);
  search.addEventListener('keydown', (e) => e.stopPropagation());

  table.addEventListener('click', (e) => {
    const head = (e.target as Element).closest<HTMLElement>('[data-sort]');
    if (head?.dataset.sort) {
      playSound('tick');
      const s = sortBy[tab];
      s.dir = s.key === head.dataset.sort ? (s.dir === 1 ? -1 : 1) : 1;
      s.key = head.dataset.sort;
      render();
      return;
    }
    const row = (e.target as Element).closest<HTMLElement>('.am-row:not(.am-head)');
    table.querySelectorAll('.am-row.sel').forEach((r) => r.classList.remove('sel'));
    row?.classList.add('sel');
  });
  // Double-click a "process" to open it, like inspecting one in Activity Monitor.
  table.addEventListener('dblclick', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('.am-row[data-href]');
    if (!row?.dataset.href) return;
    playSound('click');
    window.open(row.dataset.href, '_blank', 'noopener');
  });

  // Narrow windows drop the side stats so the graph keeps its room.
  new ResizeObserver(() => win.classList.toggle('narrow', win.offsetWidth < 720)).observe(win);

  render();
  return win;
}
