import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXTENSIONS = ['.ts', '.tsx'];

// Existing public pages, the shared chrome and the request proxy must never pull in auth, database,
// access, visibility or env-contract code, so a database outage (or a missing variable) can only
// break academy routes, and the proxy never needs more than the few variables it reads itself.
const ENTRIES = [
  'app/layout.tsx',
  'app/page.tsx',
  'app/about/page.tsx',
  'app/services/page.tsx',
  'app/examples/page.tsx',
  'app/insights/page.tsx',
  'app/insights/[slug]/page.tsx',
  'app/contact/page.tsx',
  'app/privacy/page.tsx',
  'app/not-found.tsx',
  'components/Header.tsx',
  'components/Footer.tsx',
  'proxy.ts',
];

const FORBIDDEN = [
  /^lib\/auth(\.|\/|$)/,
  /^lib\/db(\/|$)/,
  /^lib\/access(\.|\/|$)/,
  /^lib\/visibility(\.|\/|$)/,
  /^lib\/env(\.|\/|$)/,
];

const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

function resolveFile(base: string): string | null {
  const candidates = [base, ...EXTENSIONS.map((e) => base + e), ...EXTENSIONS.map((e) => path.join(base, `index${e}`))];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function resolveSpecifier(spec: string, from: string): string | null {
  if (spec.startsWith('@/')) return resolveFile(path.join(ROOT, spec.slice(2)));
  if (spec.startsWith('.')) return resolveFile(path.resolve(path.dirname(from), spec));
  return null; // bare package import
}

const rel = (file: string) => path.relative(ROOT, file).split(path.sep).join('/');

/** Every local module reachable from the entries, each with the import chain that reached it. */
function walk(entries: string[]): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  const queue: { file: string; chain: string[] }[] = entries.map((e) => ({ file: path.join(ROOT, e), chain: [e] }));
  while (queue.length) {
    const { file, chain } = queue.shift()!;
    const key = rel(file);
    if (seen.has(key)) continue;
    seen.set(key, chain);
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(IMPORT_RE)) {
      const target = resolveSpecifier(match[1], file);
      if (target) queue.push({ file: target, chain: [...chain, rel(target)] });
    }
  }
  return seen;
}

describe('public pages stay isolated from academy code', () => {
  const graph = walk(ENTRIES);

  it('walks a real module graph', () => {
    expect(graph.has('components/Header.tsx')).toBe(true);
    expect(graph.has('lib/hidden-gate.ts')).toBe(true); // reached through proxy.ts
    expect(graph.size).toBeGreaterThan(ENTRIES.length);
  });

  it('never reaches lib/auth, lib/db or lib/access', () => {
    const offenders = [...graph.entries()]
      .filter(([file]) => FORBIDDEN.some((re) => re.test(file)))
      .map(([, chain]) => chain.join(' -> '));
    expect(offenders).toEqual([]);
  });

  it('the walker would catch a violation', () => {
    // Sanity check on the walker itself: the academy gate does reach lib/access.
    const gate = walk(['lib/visibility.ts']);
    expect([...gate.keys()].some((file) => file.startsWith('lib/access'))).toBe(true);
  });
});
