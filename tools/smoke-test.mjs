// tools/smoke-test.mjs - Automated live route, SEO, GEO, and security smoke test
const SITE = process.env.SMOKE_SITE || 'https://probashi-shield.equisaas-bd.com';
const API = process.env.SMOKE_API || 'https://probashi-api.probashishield.workers.dev';

let pass = 0;
let fail = 0;

function ok(name, cond, detail = '') {
  if (cond) {
    pass++;
    console.log(`PASS: ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` (${detail})` : ''}`);
  }
}

const publicRoutes = ['/', '/demo', '/pitch', '/pitch-deck', '/agency', '/laws', '/tools', '/jobs', '/verify', '/opensource', '/business-model', '/docs', '/privacy', '/terms', '/login'];
for (const r of publicRoutes) {
  const res = await fetch(`${SITE}${r}`);
  ok(`GET ${r} -> 200`, res.status === 200, `HTTP ${res.status}`);
}

const authRes = await fetch(`${SITE}/auth`, { redirect: 'manual' });
ok('GET /auth redirects (301/302/308) to /login', [301, 302, 307, 308].includes(authRes.status), `HTTP ${authRes.status} -> ${authRes.headers.get('location')}`);

const homeHtml = await (await fetch(`${SITE}/`)).text();
ok('Canonical points to custom domain', homeHtml.includes('rel="canonical" href="https://probashi-shield.equisaas-bd.com/"'));
ok('OG image points to custom domain', homeHtml.includes('https://probashi-shield.equisaas-bd.com/og/og-default.png'));
ok('JSON-LD WebSite SearchAction present', homeHtml.includes('"@type": "SearchAction"'));

for (const asset of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/llms-full.txt', '/.well-known/security.txt', '/og/og-default.png', '/openapi.yaml']) {
  const res = await fetch(`${SITE}${asset}`);
  ok(`GET ${asset} -> 200`, res.status === 200, `HTTP ${res.status}`);
}

const openapiText = await (await fetch(`${SITE}/openapi.yaml`)).text();
ok('openapi.yaml version is 2.0.0', openapiText.includes('version: 2.0.0'));

const jobsData = await (await fetch(`${API}/api/jobs`)).json();
ok('GET /api/jobs totalOpenings === jobs.length', jobsData.totalOpenings === jobsData.jobs?.length, `totalOpenings=${jobsData.totalOpenings}, len=${jobsData.jobs?.length}`);

const vOk = await (await fetch(`${API}/api/verify/public`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: 'RL-1428' }) })).json();
ok('Verify valid RL-1428', vOk.valid === true);

const vSqli = await (await fetch(`${API}/api/verify/public`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: 'RL-1428 OR 1=1' }) })).json();
ok('Verify rejects SQLi payload RL-1428 OR 1=1', vSqli.valid === false, `valid=${vSqli.valid}`);

console.log(`\nSmoke Test Summary: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
