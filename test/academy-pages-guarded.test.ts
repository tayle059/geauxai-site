import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

// Every page under a gated route group must call its group's guard, because a forged RSC request
// can render a page without its layouts. (Route handlers gate themselves; see R2.)
const GROUPS = [
  { dir: 'app/(academy)', guard: 'requireAcademy' },
  { dir: 'app/(academy-auth)', guard: 'requireAuthPages' },
];

/** True when the default export is an async component whose first statement awaits `guard()`. */
function callsGuardFirst(source: string, guard: string): boolean {
  const component =
    /export\s+default\s+async\s+function\s+\w*\s*\([^)]*\)\s*\{\s*(?:\/\/[^\n]*\n\s*)*await\s+(\w+)\s*\(\s*\)\s*;/.exec(source);
  const imported = new RegExp(`import[^;]*\\b${guard}\\b[^;]*from\\s*['"]@/lib/visibility['"]`).test(source);
  return component?.[1] === guard && imported;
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
        .filter((file) => !callsGuardFirst(fs.readFileSync(file, 'utf8'), guard))
        .map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
      expect(offenders).toEqual([]);
    });
  }

  it('the check detects a missing or misplaced guard', () => {
    const good = `import { requireAcademy } from '@/lib/visibility';\nexport default async function P() {\n  await requireAcademy();\n  return null;\n}`;
    expect(callsGuardFirst(good, 'requireAcademy')).toBe(true);
    expect(callsGuardFirst(good.replace('await requireAcademy();', ''), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('requireAcademy();', 'requireAuthPages();'), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('  await requireAcademy();\n', '  const x = 1;\n  await requireAcademy();\n'), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace("import { requireAcademy } from '@/lib/visibility';\n", ''), 'requireAcademy')).toBe(false);
    expect(callsGuardFirst(good.replace('export default async function', 'export default function'), 'requireAcademy')).toBe(false);
  });
});
