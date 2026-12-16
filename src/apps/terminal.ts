// Terminal: a zsh-looking shell over the same virtual file system as Finder.
// Real typing (with key sounds), history (↑/↓), Tab completion, Ctrl+C / Ctrl+L,
// and a handful of commands. Unknown commands get zsh's error plus a suggestion.
import { playSound, KEY_SOUNDS, getKeySound, setKeySound, type KeySound } from '../sound';
import { esc } from '../html';
import { emit } from '../events';
import { PROFILE, CONTACT, ABOUT, EXPERIENCE, PROJECTS } from '../content';
import { resolve, walk, pathLabel, type FsNode, type FsPath } from '../fs';
import { openPath } from './finder';
import { makeWindow, type Rect } from './window';
import './terminal.css';

const USER = 'harry';
const HOST = 'macbook';

interface Shell {
  cwd: FsPath;
  print(html: string): void;
  clear(): void;
  close(): void;
}
interface Command {
  help: string;
  run(args: string[], sh: Shell): void;
  /** Hidden from `help` (easter eggs). */
  hidden?: boolean;
}

const dim = (s: string): string => `<span class="t-dim">${s}</span>`;
const bold = (s: string): string => `<span class="t-bold">${s}</span>`;
const err = (s: string): string => `<span class="t-err">${s}</span>`;
const link = (href: string, label = href): string => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;
const nameOf = (n: FsNode): string => (n.kind === 'dir' ? `<span class="t-dir">${esc(n.name)}/</span>` : esc(n.name));
const shellQuote = (word: string): string => (/\s/.test(word) ? `'${word}'` : word);

function target(sh: Shell, arg: string | undefined): { path: FsPath; node: FsNode } | null {
  const path = walk(sh.cwd, arg ?? '.');
  const node = path ? resolve(path) : null;
  return path && node ? { path, node } : null;
}

const COMMANDS: Record<string, Command> = {
  help: {
    help: 'list the commands',
    run(_a, sh) {
      const rows = Object.entries(COMMANDS).filter(([, c]) => !c.hidden)
        .map(([name, c]) => `  <span class="t-cmd">${name.padEnd(11)}</span>${dim(esc(c.help))}`);
      sh.print([bold('Available commands'), ...rows, '', dim('Tip: ↑/↓ for history, Tab to complete, Ctrl+L to clear.')].join('\n'));
    },
  },
  whoami: {
    help: 'who is this?',
    run(_a, sh) { sh.print(`${bold(esc(PROFILE.name))} — ${esc(PROFILE.title)}, ${esc(CONTACT.location)}`); },
  },
  neofetch: {
    help: 'system info, developer edition',
    run(_a, sh) {
      const logo = [
        '      ___      ',
        '     /   \\     ',
        '    | >_  |    ',
        '    |     |    ',
        '     \\___/     ',
        '   harry.dev   ',
      ];
      const info = [
        `${bold(`${USER}@${HOST}`)}`,
        dim('──────────────'),
        `${bold('OS')}        Portfolio OS 26 (3D desk edition)`,
        `${bold('Host')}      ${esc(ABOUT.education.school)}`,
        `${bold('Uptime')}    CS student since ${esc(ABOUT.education.period.split('–')[0]?.trim() ?? '')}`,
        `${bold('Shell')}     zsh (pretend)`,
        `${bold('Languages')} ${esc(ABOUT.skills.Languages?.slice(0, 4).join(', ') ?? '')}`,
        `${bold('Stack')}     ${esc(ABOUT.skills.Frameworks?.slice(0, 3).join(', ') ?? '')}`,
        `${bold('Projects')}  ${PROJECTS.length} · ${bold('Roles')} ${EXPERIENCE.length}`,
        `${bold('Contact')}   ${esc(CONTACT.email)}`,
        '',
        ['#FF5F57', '#FEBC2E', '#28C840', '#0A84FF', '#BF5AF2', '#FF9F0A'].map((c) => `<span style="color:${c}">███</span>`).join(''),
      ];
      const lines = Math.max(logo.length, info.length);
      const out: string[] = [];
      for (let i = 0; i < lines; i++) out.push(`<span class="t-logo">${esc(logo[i] ?? ' '.repeat(15))}</span>  ${info[i] ?? ''}`);
      sh.print(out.join('\n'));
    },
  },
  ls: {
    help: 'list files (ls -l for details)',
    run(args, sh) {
      const long = args.some((a) => a.startsWith('-') && a.includes('l'));
      const t = target(sh, args.find((a) => !a.startsWith('-')));
      if (!t) { sh.print(err(`ls: ${esc(args.find((a) => !a.startsWith('-')) ?? '')}: No such file or directory`)); return; }
      const list = t.node.kind === 'dir' ? t.node.children : [t.node];
      if (!long) { sh.print(list.map(nameOf).join('   ') || dim('(empty)')); return; }
      sh.print(list.map((n) => {
        const size = n.kind === 'dir' ? '-' : String(new TextEncoder().encode(n.content).length);
        return `${dim(n.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--')}  ${USER}  ${size.padStart(5)}  ${dim(esc((n.date || 'Dec 2026').padEnd(19)))}  ${nameOf(n)}`;
      }).join('\n'));
    },
  },
  cd: {
    help: 'change directory',
    run(args, sh) {
      const arg = args[0] ?? '~';
      const t = target(sh, arg);
      if (!t) sh.print(err(`cd: no such file or directory: ${esc(arg)}`));
      else if (t.node.kind !== 'dir') sh.print(err(`cd: not a directory: ${esc(arg)}`));
      else sh.cwd = t.path;
    },
  },
  pwd: {
    help: 'print working directory',
    run(_a, sh) { sh.print(`/Users/${USER}${sh.cwd.length ? `/${sh.cwd.map(esc).join('/')}` : ''}`); },
  },
  cat: {
    help: 'print a file, e.g. cat about.md',
    run(args, sh) {
      if (!args.length) { sh.print(err('usage: cat &lt;file&gt;')); return; }
      for (const arg of args) {
        const t = target(sh, arg);
        if (!t) sh.print(err(`cat: ${esc(arg)}: No such file or directory`));
        else if (t.node.kind === 'dir') sh.print(err(`cat: ${esc(arg)}: Is a directory`));
        else sh.print(t.node.content ? esc(t.node.content) : dim('(empty file)'));
      }
    },
  },
  open: {
    help: 'open a file or folder in Finder (open .)',
    run(args, sh) {
      const t = target(sh, args[0] ?? '.');
      if (!t) { sh.print(err(`The file ${esc(args[0] ?? '')} does not exist.`)); return; }
      openPath(t.path);
    },
  },
  tree: {
    help: 'show the folder tree',
    run(args, sh) {
      const t = target(sh, args[0]);
      if (!t || t.node.kind !== 'dir') { sh.print(err(`tree: ${esc(args[0] ?? '')}: not a directory`)); return; }
      const out: string[] = [bold(esc(pathLabel(t.path)))];
      const draw = (n: FsNode, prefix: string): void => {
        if (n.kind !== 'dir') return;
        n.children.forEach((c, i) => {
          const last = i === n.children.length - 1;
          out.push(`${dim(prefix + (last ? '└── ' : '├── '))}${nameOf(c)}`);
          draw(c, prefix + (last ? '    ' : '│   '));
        });
      };
      draw(t.node, '');
      sh.print(out.join('\n'));
    },
  },
  projects: {
    help: 'list my projects',
    run(_a, sh) {
      sh.print(PROJECTS.map((p) => `${bold(esc(p.name))} ${dim(esc(p.period))}\n  ${esc(p.about)}\n  ${dim(`→ open ${esc(shellQuote(`~/Projects/${p.name}`))}`)}`).join('\n\n'));
    },
  },
  experience: {
    help: 'where I have worked',
    run(_a, sh) {
      sh.print(EXPERIENCE.map((x) => `${bold(esc(x.role))} @ ${esc(x.org)} ${dim(esc(x.period))}\n  ${esc(x.about)}`).join('\n\n'));
    },
  },
  skills: {
    help: 'languages, frameworks and tools',
    run(_a, sh) {
      sh.print(Object.entries(ABOUT.skills).map(([g, list]) => `${bold(esc(g.padEnd(24)))}${esc(list.join(', '))}`).join('\n'));
    },
  },
  contact: {
    help: 'how to reach me',
    run(args, sh) {
      sh.print([
        `${bold('email   ')} <a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>`,
        `${bold('linkedin')} ${link(CONTACT.linkedin)}`,
        `${bold('github  ')} ${link(CONTACT.github)}`,
        dim('Run `contact --card` to open my contact card on the laptop.'),
      ].join('\n'));
      if (args.includes('--card')) emit('goto-screen', { name: 'Screen_Laptop', app: 'contacts' });
    },
  },
  github: {
    help: 'open my GitHub',
    run(_a, sh) { sh.print(`Opening ${link(CONTACT.github)} …`); window.open(CONTACT.github, '_blank', 'noopener'); },
  },
  resume: {
    help: 'download my CV',
    run(_a, sh) { sh.print(`Opening ${link(CONTACT.cv, 'cv.pdf')} …`); window.open(CONTACT.cv, '_blank', 'noopener'); },
  },
  keyboard: {
    help: 'change the typing sound (keyboard clicky)',
    run(args, sh) {
      const pick = args[0]?.toLowerCase();
      if (!pick) {
        sh.print([
          bold('Typing sounds'),
          ...KEY_SOUNDS.map((k) => `  ${k === getKeySound() ? '<span class="t-ok">●</span>' : ' '} ${k}`),
          dim('Usage: keyboard &lt;name&gt;'),
        ].join('\n'));
        return;
      }
      if (!KEY_SOUNDS.includes(pick as KeySound)) {
        sh.print(err(`keyboard: unknown sound: ${esc(pick)}`) + `\n${dim(`Try one of: ${KEY_SOUNDS.join(', ')}`)}`);
        return;
      }
      setKeySound(pick as KeySound);
      sh.print(`Typing sound set to ${bold(pick)}. Type away.`);
    },
  },
  echo: { help: 'print text', run(args, sh) { sh.print(esc(args.join(' '))); } },
  date: { help: 'current date and time', run(_a, sh) { sh.print(new Date().toString().replace(/ GMT.*/, '')); } },
  history: { help: 'commands you have typed', run() { /* handled by the shell */ } },
  clear: { help: 'clear the screen', run(_a, sh) { sh.clear(); } },
  exit: { help: 'close this window', run(_a, sh) { sh.close(); } },
  sudo: {
    help: '', hidden: true,
    run(args, sh) {
      if (args.join(' ').toLowerCase() === 'hire harry') {
        sh.print(`${bold('[sudo] password for recruiter:')} ********\n<span class="t-ok">✔ Access granted.</span> Great choice. Let's talk → <a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>`);
      } else {
        sh.print(err(`${USER} is not in the sudoers file. This incident will be reported.`) + '\n' + dim('(psst: try `sudo hire harry`)'));
      }
    },
  },
  rm: { help: '', hidden: true, run(_a, sh) { sh.print(err('rm: nice try. These files are read-only.')); } },
  vim: { help: '', hidden: true, run(_a, sh) { sh.print(dim("You can't exit vim here either. Try `cat` instead.")); } },
  nano: { help: '', hidden: true, run(_a, sh) { sh.print(dim('Read-only system. Try `cat` instead.')); } },
};
const ALIASES: Record<string, string> = { ll: 'ls -l', cv: 'resume', about: 'cat ~/about.md', '?': 'help' };

// Shell-style word splitting: spaces separate words, quotes keep spaces inside a
// word, and quoted + unquoted parts next to each other join ('My Dir'/file).
interface Token { value: string; start: number }
function parse(line: string): Token[] {
  const tokens: Token[] = [];
  let cur: Token | null = null;
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quote) {
      if (ch === quote) quote = null;
      else cur!.value += ch;
    } else if (ch === "'" || ch === '"') {
      if (!cur) { cur = { value: '', start: i }; tokens.push(cur); }
      quote = ch;
    } else if (/\s/.test(ch)) {
      cur = null;
    } else {
      if (!cur) { cur = { value: '', start: i }; tokens.push(cur); }
      cur.value += ch;
    }
  }
  return tokens;
}
const tokenize = (line: string): string[] => parse(line).map((t) => t.value);

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length]![b.length]!;
}
function suggest(word: string): string | null {
  const names = [...Object.keys(COMMANDS).filter((n) => !COMMANDS[n]!.hidden), ...Object.keys(ALIASES)];
  let best: string | null = null;
  let bestD = 3;
  for (const n of names) {
    const dd = distance(word.toLowerCase(), n);
    if (dd < bestD) { bestD = dd; best = n; }
  }
  return best;
}

/* ------------------------------------------------------------------ window */

export function buildTerminal(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'terminal', title: `${USER} — -zsh — 80×24`, rect, className: 'dark twin' });
  win.insertAdjacentHTML('beforeend', `
    <div class="tbody">
      <div class="tout"></div>
      <div class="tline"><span class="tprompt"></span><span class="tinput"></span><span class="tcursor"></span><input class="tkeys" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal input"></div>
    </div>`);
  const body = win.querySelector<HTMLElement>('.tbody')!;
  const out = win.querySelector<HTMLElement>('.tout')!;
  const promptEl = win.querySelector<HTMLElement>('.tprompt')!;
  const shown = win.querySelector<HTMLElement>('.tinput')!;
  const keys = win.querySelector<HTMLInputElement>('.tkeys')!;

  const history: string[] = [];
  let hIndex = 0;
  const prompt = (cwd: FsPath): string =>
    `<span class="t-user">${USER}@${HOST}</span> <span class="t-path">${esc(pathLabel(cwd))}</span> %`;

  const sh: Shell = {
    cwd: [],
    print(html) { out.insertAdjacentHTML('beforeend', `<div class="t-out">${html}</div>`); },
    clear() { out.innerHTML = ''; },
    close() { win.querySelector<HTMLElement>('.lights i')?.click(); },
  };

  function greet(): void {
    const d = new Date();
    sh.print(dim(`Last login: ${d.toDateString().slice(0, 10)} ${d.toTimeString().slice(0, 8)} on ttys000`));
    sh.print(`Welcome! Type ${bold('help')} to see what you can do here.`);
  }
  function refresh(): void {
    promptEl.innerHTML = `${prompt(sh.cwd)} `;
    shown.textContent = keys.value;
    body.scrollTop = body.scrollHeight;
    // Phone browsers scroll the focused input into view on their own, sometimes a
    // frame later; pin the view to the command line again once they have.
    requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  }

  function run(line: string): void {
    out.insertAdjacentHTML('beforeend', `<div class="t-echo">${prompt(sh.cwd)} ${esc(line)}</div>`);
    const trimmed = line.trim();
    if (!trimmed) return;
    history.push(trimmed);
    hIndex = history.length;
    let [cmd = '', ...args] = tokenize(trimmed);
    const alias = ALIASES[cmd];
    if (alias) [cmd = '', ...args] = [...tokenize(alias), ...args];
    if (cmd === 'history') { sh.print(history.map((h, i) => `${dim(String(i + 1).padStart(4))}  ${esc(h)}`).join('\n')); return; }
    const command = COMMANDS[cmd];
    if (command) { command.run(args, sh); return; }
    const hint = suggest(cmd);
    sh.print(`${err(`zsh: command not found: ${esc(cmd)}`)}${hint ? `\n${dim('Did you mean')} <span class="t-cmd">${hint}</span>${dim('?')}` : ''}\n${dim('Type `help` to see available commands.')}`);
  }

  function complete(): void {
    const value = keys.value;
    const tokens = parse(value);
    const atNewWord = !value.trim() || /\s$/.test(value);
    const last = atNewWord ? null : tokens[tokens.length - 1] ?? null;
    const word = last?.value ?? '';
    const start = last?.start ?? value.length;

    let options: string[];
    if (tokens.length <= 1 && !atNewWord) {
      options = [...Object.keys(COMMANDS).filter((n) => !COMMANDS[n]!.hidden), ...Object.keys(ALIASES)].filter((n) => n.startsWith(word));
    } else {
      const slash = word.lastIndexOf('/');
      const base = word.slice(0, slash + 1);
      const partial = word.slice(slash + 1).toLowerCase();
      const dirPath = walk(sh.cwd, base || '.');
      const node = dirPath ? resolve(dirPath) : null;
      options = node?.kind === 'dir'
        ? node.children.filter((c) => c.name.toLowerCase().startsWith(partial)).map((c) => base + c.name + (c.kind === 'dir' ? '/' : ''))
        : [];
    }
    if (!options.length) return;
    if (options.length === 1) {
      const only = options[0]!;
      keys.value = value.slice(0, start) + shellQuote(only) + (only.endsWith('/') ? '' : ' ');
      return;
    }
    // Several matches: extend to their common prefix, then list them.
    let common = options[0]!;
    for (const o of options) while (!o.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
    if (common.length > word.length) keys.value = value.slice(0, start) + shellQuote(common);
    sh.print(`${prompt(sh.cwd)} ${esc(value)}`);
    sh.print(options.map((o) => esc(o.slice(o.lastIndexOf('/', o.length - 2) + 1))).join('   '));
  }

  keys.addEventListener('keydown', (e) => {
    e.stopPropagation(); // keep Escape / Enter from reaching the 3D scene
    if (e.key.length === 1 || ['Backspace', 'Enter', 'Tab', 'Delete'].includes(e.key)) playSound('key', 0.4);
    if (e.key === 'Enter') {
      e.preventDefault();
      const line = keys.value;
      keys.value = '';
      run(line);
      refresh(); // jump to the new prompt now, not a frame later
    } else if (e.key === 'Tab') {
      e.preventDefault();
      complete();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      hIndex = Math.max(0, Math.min(history.length, hIndex + (e.key === 'ArrowUp' ? -1 : 1)));
      keys.value = history[hIndex] ?? '';
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      out.insertAdjacentHTML('beforeend', `<div class="t-echo">${prompt(sh.cwd)} ${esc(keys.value)}^C</div>`);
      keys.value = '';
    } else if ((e.ctrlKey && e.key.toLowerCase() === 'l') || (e.metaKey && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      sh.clear();
    }
    requestAnimationFrame(refresh);
  });
  keys.addEventListener('input', refresh);
  keys.addEventListener('focus', () => win.classList.add('typing'));
  keys.addEventListener('blur', () => win.classList.remove('typing'));

  // Clicking anywhere in the window types into the shell (unless you are selecting text or clicking a link).
  body.addEventListener('mouseup', (e) => {
    if ((e.target as Element).closest('a') || window.getSelection()?.toString()) return;
    keys.focus({ preventScroll: true });
  });
  win.addEventListener('winfocus', () => {
    if (win.closest('.mac.awake')) keys.focus({ preventScroll: true });
  });
  // A fresh session each time the window is closed and opened again.
  win.addEventListener('winclose', () => {
    sh.clear();
    sh.cwd = [];
    keys.value = '';
    greet();
    refresh();
  });
  window.addEventListener('screenchange', (e) => { if (!e.detail.zoomed) keys.blur(); });

  greet();
  refresh();
  return win;
}

