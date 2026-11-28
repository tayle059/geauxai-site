import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCAN = ['app', 'components', 'lib', 'content'];

// Question banks hold the answer key. Only server code may import them: other `*.server.ts` modules,
// server-action files ('use server') and route handlers. Anything else could end up in a client bundle.
// Test files are not part of any bundle and are skipped.
const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

const importsQuestionBank = (source: string): boolean =>
  [...source.matchAll(IMPORT_RE)].some((match) => /(?:^|\/)questions\.server(?:\.tsx?)?$/.test(match[1]));

/** True when the file's first statement (after comments) is the 'use server' directive. */
const isServerActionFile = (source: string): boolean =>
  /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*['"]use server['"]/.test(source);

function isAllowedImporter(file: string, source: string): boolean {
  const name = path.basename(file);
  return /\.server\.tsx?$/.test(name) || /^route\.tsx?$/.test(name) || isServerActionFile(source);
}

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(tsx?|jsx?|mjs|mdx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('answer keys stay on the server', () => {
  it('only *.server.ts modules, server actions and route handlers import a questions.server module', () => {
    const files = SCAN.flatMap((dir) => sourceFiles(path.join(ROOT, dir)));
    expect(files.length).toBeGreaterThan(20);
    const offenders = files
      .filter((file) => {
        const source = fs.readFileSync(file, 'utf8');
        return importsQuestionBank(source) && !isAllowedImporter(file, source);
      })
      .map((file) => path.relative(ROOT, file).split(path.sep).join('/'));
    expect(offenders).toEqual([]);
  });

  it('the real importers are found (the scan is not vacuous)', () => {
    const source = fs.readFileSync(path.join(ROOT, 'lib/learn/exam-actions.ts'), 'utf8');
    expect(importsQuestionBank(source)).toBe(true);
    expect(isServerActionFile(source)).toBe(true);
  });

  it('the check catches a violation', () => {
    const client = `'use client';\nimport { getQuestionBank } from '@/lib/learn/questions.server';\n`;
    expect(importsQuestionBank(client)).toBe(true);
    expect(isAllowedImporter('components/academy/Bad.tsx', client)).toBe(false);
    expect(importsQuestionBank(`import { questions } from './questions.server';`)).toBe(true);
    expect(importsQuestionBank(`const q = await import("../x/questions.server.ts");`)).toBe(true);
    expect(importsQuestionBank(`import { a } from '@/lib/learn/questions';`)).toBe(false);
    expect(isAllowedImporter('lib/x.ts', `// note\n/* block */\n'use server';\nimport '@/lib/learn/questions.server';`)).toBe(true);
    expect(isAllowedImporter('lib/x.ts', `const s = 'use server';\nimport '@/lib/learn/questions.server';`)).toBe(false);
    expect(isAllowedImporter('app/(academy)/x/route.ts', '')).toBe(true);
    expect(isAllowedImporter('content/courses/x/questions.server.ts', '')).toBe(true);
  });
});
