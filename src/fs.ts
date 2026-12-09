// A small virtual file system built from content.ts. Finder and Terminal both read it,
// so `cd Projects` in Terminal and double-clicking "Projects" in Finder agree.
//
//   ~ (the desktop)
//   ├── about.md
//   ├── Experience/<company>/{README.md, tech-stack.json, motivation.md, learned.md}
//   └── Projects/<project>/{README.md, tech-stack.json, motivation.md, learned.md, GitHub.webloc}
import { PROFILE, CONTACT, ABOUT, EXPERIENCE, PROJECTS } from './content';
import type { ExperienceEntry, ProjectEntry } from './content';
import { has } from './html';

export interface FileNode {
  kind: 'file';
  name: string;
  /** Text content (markdown, JSON…). Empty string = empty file. */
  content: string;
  /** Shown in Finder's "Date Modified" column. */
  date: string;
  /** For .webloc shortcuts: the address they open. */
  url?: string;
}

export interface DirNode {
  kind: 'dir';
  name: string;
  date: string;
  children: FsNode[];
}

export type FsNode = FileNode | DirNode;

const file = (name: string, content: string, date = '', url?: string): FileNode =>
  ({ kind: 'file', name, content, date, ...(url ? { url } : {}) });
const dir = (name: string, children: FsNode[], date = ''): DirNode => ({ kind: 'dir', name, date, children });

const bullets = (items: string[]): string => items.filter(has).map((x) => `- ${x}`).join('\n');

function aboutMd(): string {
  const e = ABOUT.education;
  const parts = [
    `# ${PROFILE.name}`,
    `**${PROFILE.title}** · ${CONTACT.location}`,
    has(ABOUT.intro) ? ABOUT.intro : '',
    '## Education',
    `**${e.school}** — ${e.degree}`,
    `*${e.period} · ${e.location}*`,
    bullets(e.notes),
    '## Skills',
    Object.entries(ABOUT.skills).map(([group, list]) => `- **${group}:** ${list.join(', ')}`).join('\n'),
    '## Awards & Activities',
    ABOUT.awards.map((a) => `### ${a.name}\n*${a.date} · ${a.stack.join(', ')}*\n\n${a.text}${a.repo ? `\n\n[GitHub](${a.repo})` : ''}`).join('\n\n'),
    '## Find my work',
    '- `Experience/` — where I have worked',
    '- `Projects/` — things I have built',
    '## Contact',
    '[Get in touch →](app://contacts)',
  ];
  return parts.filter(has).join('\n\n');
}

function readme(title: string, meta: string[], item: ExperienceEntry | ProjectEntry): string {
  return [
    `# ${title}`,
    `*${meta.filter(has).join(' · ')}*`,
    has(item.about) ? item.about : '',
    has(item.results) ? `## Results\n\n${bullets(item.results)}` : '',
    has(item.did) ? `## What I did\n\n${bullets(item.did)}` : '',
  ].filter(has).join('\n\n');
}

function techStack(item: ExperienceEntry | ProjectEntry): string {
  return JSON.stringify({ stack: item.stack }, null, 2);
}

function entryFiles(title: string, meta: string[], item: ExperienceEntry | ProjectEntry, date: string): FsNode[] {
  return [
    file('README.md', readme(title, meta, item), date),
    file('tech-stack.json', techStack(item), date),
    file('motivation.md', item.why, date),
    file('learned.md', item.learned, date),
  ];
}

function experienceDir(x: ExperienceEntry): DirNode {
  return dir(x.org, entryFiles(`${x.role} · ${x.org}`, [x.location, x.period], x, x.period), x.period);
}

function projectDir(p: ProjectEntry): DirNode {
  const files = entryFiles(p.name, [p.period], p, p.period);
  if (p.repo) files.push(file('GitHub.webloc', p.repo, p.period, p.repo));
  if (p.live) files.push(file('Live demo.webloc', p.live, p.period, p.live));
  return dir(p.name, files, p.period);
}

export const HOME: DirNode = dir('harry', [
  file('about.md', aboutMd()),
  dir('Experience', EXPERIENCE.map(experienceDir)),
  dir('Projects', PROJECTS.map(projectDir)),
]);

/* ------------------------------------------------------------------ paths */

/** Path segments below home, e.g. ['Projects', 'Freshly']. */
export type FsPath = string[];

export const pathLabel = (path: FsPath): string => (path.length ? `~/${path.join('/')}` : '~');

export function resolve(path: FsPath): FsNode | null {
  let node: FsNode = HOME;
  for (const part of path) {
    if (node.kind !== 'dir') return null;
    const next: FsNode | undefined = node.children.find((c) => c.name === part);
    if (!next) return null;
    node = next;
  }
  return node;
}

/** Resolve a typed path ("..", "~/Projects", "proj" with case-insensitive match) from cwd. */
export function walk(cwd: FsPath, input: string): FsPath | null {
  let parts: FsPath = input.startsWith('~') || input.startsWith('/') ? [] : [...cwd];
  for (const seg of input.replace(/^~\/?|^\//, '').split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') { parts.pop(); continue; }
    const here = resolve(parts);
    if (!here || here.kind !== 'dir') return null;
    const match = here.children.find((c) => c.name === seg)
      ?? here.children.find((c) => c.name.toLowerCase() === seg.toLowerCase());
    if (!match) return null;
    parts = [...parts, match.name];
  }
  return parts;
}

export const extOf = (name: string): string => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

export function kindOf(node: FsNode): string {
  if (node.kind === 'dir') return 'Folder';
  switch (extOf(node.name)) {
    case 'md': return 'Markdown';
    case 'json': return 'JSON';
    case 'webloc': return 'Web Location';
    default: return 'Document';
  }
}

export function sizeOf(node: FsNode): string {
  if (node.kind === 'dir') return `${node.children.length} item${node.children.length === 1 ? '' : 's'}`;
  const bytes = new TextEncoder().encode(node.content).length;
  if (!bytes) return 'Zero bytes';
  return bytes < 1000 ? `${bytes} bytes` : `${(bytes / 1000).toFixed(1)} KB`;
}
