// Checks a running build of the site while the academy is hidden: every academy path must answer
// exactly like an unknown path (/nope, /api/nope), with no trace of the academy in the body.
//
//   npx next build --webpack
//   LEARN_PUBLIC=false npx next start -p 3417   (in another terminal)
//   node scripts/check-hidden-404.mjs http://localhost:3417
//
// Exits 1 on any difference. Prints status codes and sizes only, never a secret.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const base = (process.argv[2] ?? 'http://localhost:3417').replace(/\/+$/, '');
const root = path.resolve(import.meta.dirname, '..');

// The CSS chunks that only academy pages load (kit, learn, account and badge styles).
const cssDir = path.join(root, '.next', 'static', 'css');
const markers = ['--kit-good', '.learn-back', '.badge-layout', '.account-stack'];
const academyCss = fs.existsSync(cssDir)
  ? fs.readdirSync(cssDir).filter((file) => markers.some((m) => fs.readFileSync(path.join(cssDir, file), 'utf8').includes(m)))
  : [];

const ACADEMY = [
  ['GET', '/'],
  ['GET', '/privacy'],
  ['GET', '/robots.txt'],
  ['GET', '/sitemap.xml'],
  ['GET', '/%6cearn'],
  ['GET', '/api/stripe/%77ebhook'],
  ['GET', '/learn'],
  ['GET', '/learn/ai-basics-sample'],
  ['GET', '/learn/ai-basics-sample/exam'],
  ['GET', '/learn/ai-basics-sample/video/intro.mp4'],
  ['GET', '/account'],
  ['GET', '/account/sign-in'],
  ['GET', '/account/admin'],
  ['GET', '/badges/AAAAAAAAAAAAAAAAAAAAAA'],
  ['GET', '/terms'],
  ['GET', '/api/auth/get-session'],
  ['GET', '/api/preview'],
  ['GET', '/api/preview?key=wrong'],
  ['GET', '/api/stripe/webhook'],
  ['POST', '/api/auth/sign-up/email'],
  ['POST', '/learn/ai-basics-sample/buy'],
];

const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);

// Response headers that legitimately differ between two requests.
const VOLATILE = new Set(['date', 'connection', 'keep-alive', 'transfer-encoding', 'content-length']);

async function fetchOne(method, p, rsc) {
  const headers = rsc ? { RSC: '1' } : {};
  if (method === 'POST') headers['content-type'] = 'application/json';
  const res = await fetch(base + p, { method, headers, redirect: 'manual', body: method === 'POST' ? '{}' : undefined });
  const body = await res.text();
  const names = [...res.headers.keys()].filter((name) => !VOLATILE.has(name)).sort();
  const headerText = names.map((name) => `${name}: ${res.headers.get(name)}`).join('\n');
  return { status: res.status, type: (res.headers.get('content-type') ?? '').split(';')[0], bytes: body.length, body, headerText };
}

const rows = [];
let failed = false;
for (const rsc of [false, true]) {
  const pageRef = await fetchOne('GET', '/nope', rsc);
  const apiRef = await fetchOne('GET', '/api/nope', rsc);
  rows.push({ request: `GET /nope${rsc ? ' [RSC]' : ''}`, status: pageRef.status, type: pageRef.type, bytes: pageRef.bytes, sha: sha(pageRef.body), verdict: 'reference' });
  rows.push({ request: `GET /api/nope${rsc ? ' [RSC]' : ''}`, status: apiRef.status, type: apiRef.type, bytes: apiRef.bytes, sha: sha(apiRef.body), verdict: 'reference' });
  for (const [method, p] of ACADEMY) {
    const got = await fetchOne(method, p, rsc);
    const ref = p.startsWith('/api/') ? apiRef : pageRef;
    const problems = [];
    if (got.status !== 404) problems.push(`status ${got.status}`);
    if (got.type !== ref.type) problems.push(`type ${got.type}`);
    if (got.body.includes('(academy')) problems.push('(academy) segment');
    if (academyCss.some((file) => got.body.includes(file))) problems.push('academy CSS');
    if ((got.body.match(/<meta name="robots"/g) ?? []).length !== (ref.body.match(/<meta name="robots"/g) ?? []).length) problems.push('robots tags differ');
    if (got.bytes !== ref.bytes) problems.push(`size ${got.bytes} vs ${ref.bytes}`);
    if (got.body !== ref.body) problems.push('body differs');
    // Known residual: Next itself adds x-nextjs-rewritten-path (and x-nextjs-rewritten-query when the
    // URL has a query) to the RSC response of any rewritten request, config rewrites included, so only
    // a hand-made RSC request can see it.
    const isResidual = (line) => line === 'x-nextjs-rewritten-path: /__not-found' || line.startsWith('x-nextjs-rewritten-query: ');
    const lines = got.headerText.split('\n');
    const residual = rsc && lines.some(isResidual);
    const headerText = lines.filter((line) => !(rsc && isResidual(line))).join('\n');
    // The academy owns its whole domain, so unknown paths go through the same rewrite and carry the same residual.
    const refHeaders = ref.headerText.split('\n').filter((line) => !(rsc && isResidual(line))).join('\n');
    if (headerText !== refHeaders) problems.push('headers differ');
    if (/x-middleware|x-nextjs-rewritten/i.test(headerText)) problems.push('rewrite header');
    if (problems.length) failed = true;
    const verdict = problems.join(', ') || (residual ? 'same, except x-nextjs-rewritten-path (known, RSC only)' : 'same as reference');
    rows.push({ request: `${method} ${p}${rsc ? ' [RSC]' : ''}`, status: got.status, type: got.type, bytes: got.bytes, sha: sha(got.body), verdict });
  }
}

console.log(`academy CSS chunks checked: ${academyCss.join(', ') || '(none found: build first)'}`);
console.table(rows);
if (!academyCss.length) failed = true;
console.log(failed ? 'FAIL: the hidden academy is distinguishable from an unknown path.' : 'PASS: every academy path answers exactly like an unknown path.');
process.exit(failed ? 1 : 0);
