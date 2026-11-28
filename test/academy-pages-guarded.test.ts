import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

// Every page under a gated route group must call its group's guard, because a forged RSC request
// can render a page without its layouts (R9), and so must any generateMetadata it exports (R10).
// Badge pages have their own group and guard: they stay public after launch even if LEARN_PUBLIC is
// switched off. (Route handlers gate themselves; see R2.)
const GROUPS = [
  { dir: 'app/(academy)', guard: 'requireAcademy' },
  { dir: 'app/(academy-auth)', guard: 'requireAuthPages' },
  { dir: 'app/(academy-badges)', guard: 'requireBadgeVisibility' },
];

/** True when the default export is an async component whose first statement awaits `guard()`. */
function callsGuardFirst(source: string, guard: string): boolean {
  const component =
    /export\s+default\s+async\s+function\s+\w*\s*\([^)]*\)\s*\{\s*(?:\/\/[^\n]*\n\s*)*await\s+(\w+)\s*\(\s*\)\s*;/.exec(source);
  const imported = new RegExp(`import[^;]*\\b${guard}\\b[^;]*from\\s*['"]@/lib/visibility['"]`).test(source);
  return component?.[1] === guard && imported;
}

/** True when the file exports no generateMetadata, or one whose first statement awaits `guard()` (R10). */
function metadataGuardedFirst(source: string, guard: string): boolean {
  if (!/export\s+(?:async\s+)?function\s+generateMetadata\b/.test(source)) return true;
  const fn =
    /export\s+async\s+function\s+generateMetadata\s*\([^)]*\)\s*(?::\s*[^{]+)?\{\s*(?:\/\/[^\n]*\n\s*)*await\s+(\w+)\s*\(\s*\)\s*;/.exec(source);
  return fn?.[1] === guard;
}

function pages(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...pages(full));
    else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('academy pages call their visibility guard first', () => {
  for (const { dir, guard } of GROUPS) {
    it(`every page under ${dir} awaits ${guard}() first`, () => {
      const found = pages(path.join(ROOT, dir));
      expect(found.length).toBeGreaterThan(0);
      const offenders = found
        .filter((file) => {
          const source = fs.readFileSync(file, 'utf8');
          return !callsGuardFirst(source, guard) || !metadataGuardedFirst(source, guard);
        })
        .map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
      expect(offenders).toEqual([]);
    });
  }

  it('the badge guard is used only by badge pages, and badge pages live only in their own group', () => {
    const offenders: string[] = [];
    for (const { dir } of GROUPS) {
      for (const file of pages(path.join(ROOT, dir))) {
        const relPath = path.relative(ROOT, file).split(path.sep).join('/');
        const usesBadgeGuard = /\brequireBadgeVisibility\b/.test(fs.readFileSync(file, 'utf8'));
        const isBadgePage = relPath.startsWith('app/(academy-badges)/badges/');
        if (usesBadgeGuard !== isBadgePage) offenders.push(relPath);
      }
    }
    expect(offenders).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, 'app/(academy)/badges'))).toBe(false);
    expect(pages(path.join(ROOT, 'app/(academy-badges)')).every((file) => file.includes(`${path.sep}badges${path.sep}`))).toBe(true);
  });

  it('the check detects a missing or misplaced guard', () => {
    const good = `import { requireAcademy } from '@/lib/visibility';\nexport default async function P() {\n  await requireAcademy();\n  return null;\n}`;
    expect(callsGuardFirst(good, 'requireAcademy')).toBe(true);
    expect(callsGuardFirst(good.replace('await requireAcademy();', ''), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('requireAcademy();', 'requireAuthPages();'), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('  await requireAcademy();\n', '  const x = 1;\n  await requireAcademy();\n'), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace("import { requireAcademy } from '@/lib/visibility';\n", ''), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('export default async function', 'export default function'), 'requireAcademy')).toBe(false);

    // A badge page may use the badge guard instead, and only that guard counts for its group.
    const badge = good.replaceAll('requireAcademy', 'requireBadgeVisibility');
    expect(callsGuardFirst(badge, 'requireBadgeVisibility')).toBe(true);
    expect(callsGuardFirst(badge, 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good, 'requireBadgeVisibility')).toBe(false);
  });

  it('the check detects an unguarded or late-guarded generateMetadata', () => {
    const meta = (body: string) => `export async function generateMetadata({ params }: Props): Promise<Metadata> {\n${body}\n}`;
    expect(metadataGuardedFirst('export const metadata = {};', 'requireAcademy')).toBe(true);
    expect(metadataGuardedFirst(meta('  await requireAcademy();\n  return {};'), 'requireAcademy')).toBe(true);
    expect(metadataGuardedFirst(meta('  // R10\n  await requireAcademy();\n  return {};'), 'requireAcademy')).toBe(true);
    expect(metadataGuardedFirst(meta('  const { id } = await params;\n  await requireAcademy();'), 'requireAcademy')).toBe(false);
    expect(metadataGuardedFirst(meta('  return {};'), 'requireAcademy')).toBe(false);
    expect(metadataGuardedFirst(meta('  await requireAuthPages();'), 'requireAcademy')).toBe(false);
    expect(metadataGuardedFirst('export function generateMetadata() {\n  return {};\n}', 'requireAcademy')).toBe(false);
  });
});
