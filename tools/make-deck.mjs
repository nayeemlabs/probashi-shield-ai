// Generate 3-minute championship pitch deck PPTX - ProbashiShield AI (Team CLYBo)
// Usage: node tools/make-deck.mjs  ->  docs/ProbashiShield_Pitch_Deck.pptx
import PptxGenJS from 'pptxgenjs'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const p = new PptxGenJS()
p.layout = 'LAYOUT_WIDE'
p.author = 'Team CLYBo - ProbashiShield AI'
p.title = 'ProbashiShield AI (v2.0) - 3-Minute Championship Pitch Deck'

const PAPER = 'F5F0E6', PAPER2 = 'ECE5D6', NAVY = '0B2A4A', EMERALD = '0B5D45', INK = '17231E', MUTED = '5A6B64', RULE = 'CEC6B8'
const logoPath = join(root, 'web', 'public', 'brand', 'logo-1024.png')

function slide(title, kicker, num) {
  const s = p.addSlide()
  s.background = { color: PAPER }
  if (kicker) s.addText(kicker, { x: 0.6, y: 0.35, w: 10.5, h: 0.32, fontSize: 11, color: EMERALD, bold: true, fontFace: 'Consolas' })
  s.addText(title, { x: 0.6, y: 0.68, w: 11.8, h: 0.72, fontSize: 27, bold: true, color: NAVY, fontFace: 'Georgia' })
  s.addShape(p.shapes.RECTANGLE, { x: 0.6, y: 1.42, w: 12.1, h: 0.02, fill: { color: RULE } })
  s.addText('ProbashiShield AI · Team CLYBo · probashi-shield.equisaas-bd.com | probashi-shield.pages.dev', { x: 0.6, y: 7.05, w: 10.8, h: 0.3, fontSize: 9.5, color: MUTED, fontFace: 'Consolas' })
  s.addText(`${String(num).padStart(2, '0')} / 10`, { x: 11.5, y: 7.05, w: 1.2, h: 0.3, fontSize: 9.5, color: MUTED, align: 'right', fontFace: 'Consolas' })
  return s
}

function bullets(s, items, x = 0.6, y = 1.65, w = 12.0, size = 16) {
  s.addText(
    items.map((t) => ({ text: t, options: { bullet: { code: '25AA' }, breakLine: true } })),
    { x, y, w, h: 5.1, fontSize: size, color: INK, valign: 'top', lineSpacing: 24, fontFace: 'Segoe UI' },
  )
}

// 1. Cover
let s = p.addSlide()
s.background = { color: NAVY }
s.addText('INTERNATIONAL AI BUILDERS CONGRESS 2026 · CLOUDCAMP BD · IDEA TO UNICORN', { x: 0.7, y: 0.45, w: 11.9, h: 0.35, fontSize: 11, color: '6EE7B7', bold: true, fontFace: 'Consolas' })
if (existsSync(logoPath)) {
  s.addImage({ path: logoPath, x: 9.8, y: 1.5, w: 2.6, h: 2.6 })
}
s.addText('ProbashiShield AI', { x: 0.7, y: 1.55, w: 8.8, h: 1.0, fontSize: 48, bold: true, color: 'F7F4EC', fontFace: 'Georgia' })
s.addText('Bangla-First AI Legal Guardian for 1.2 Crore Migrant Workers', { x: 0.7, y: 2.65, w: 8.8, h: 0.65, fontSize: 22, color: '6EE7B7', fontFace: 'Segoe UI' })
s.addText('Verify Arabic contracts before departure · Check BMET agencies via 6-source live OSINT · Monitor monthly welfare · Dispatch GPS-tagged embassy rescue dossiers', { x: 0.7, y: 3.45, w: 8.8, h: 1.1, fontSize: 15, color: 'D1FAE5', fontFace: 'Segoe UI' })
s.addText('LIVE: https://probashi-shield.equisaas-bd.com   |   MIRROR: https://probashi-shield.pages.dev\n$35.56B FY26 Remittances · 200+ Live Tools · 195 Countries · BMET Helpline 16135', { x: 0.7, y: 5.55, w: 11.8, h: 0.85, fontSize: 12, color: 'A7F3D0', fontFace: 'Consolas' })
s.addText('01 / 10 · 0:00-0:15', { x: 10.6, y: 6.95, w: 2.1, h: 0.3, fontSize: 10, color: 'A7F3D0', align: 'right', fontFace: 'Consolas' })

// 2. Crisis & Research Data (Impact 20%)
s = slide('Economic Backbone, Yet 60%+ Face Broker Fraud', '02 · REAL-WORLD IMPACT (20%) · 0:15-0:35', 2)
bullets(s, [
  '11.3 lakh Bangladeshis migrated in 2025 (BMET, +11.27% YoY; >75% less-skilled/semi-skilled)',
  'Mean migration cost: BDT 4,17,000 (~$3,800 USD) per worker (ILO / BBS survey)',
  '1 in 5 workers who pay advance broker fees never depart at all (Official White Paper)',
  'Formal BMET mediation recovers only 12%-15% of stolen migration fees after the fact',
  'Typical Trap: Verbal "AC Tech, SAR 2,500" -> Arabic "Cleaner, SAR 800" + passport held (KSA Decision 166) + BDT 3.5L vs BDT 1.65L legal cap',
])

// 3. Innovation & Differentiation (Innovation 20%)
s = slide('Beyond Chatbots: 3-Stage Forensic AI Guardian', '03 · INNOVATION & AI DIFFERENTIATION (20%) · 0:35-0:58', 3)
s.addTable([
  ['Capability', 'Generic AI (ChatGPT)', 'Legacy Portals / NGOs', 'ProbashiShield AI (v2.0)'],
  ['Photo Tampering / ELA', 'Not supported', 'Manual visual check', 'Browser-Native HTML5 Canvas ELA (0.4s local)'],
  ['Arabic -> Bangla Voice', 'OCR hallucinations & English UX', 'None', 'Tesseract OCR + VLM Verify + 1-Tap Bangla Audio'],
  ['Agency & Sponsor Graph', 'No live registry or graph', 'Static PDF lists', '6-Source Live OSINT + Agency-Kafil Graph RAG'],
  ['Welfare & GPS Rescue', 'None', 'Slow reactive paperwork', 'Family Heartbeat + GPS Embassy EOC Dossier'],
], { x: 0.6, y: 1.75, w: 12.1, fontSize: 13.5, border: { pt: 1, color: RULE }, fill: { color: PAPER2 }, color: INK, valign: 'middle' })

// 4. Technical Execution & AI Depth (20%)
s = slide('Edge Architecture, 3-Tier AI Mesh & 5 MCP Servers', '04 · TECHNICAL EXECUTION (20%) · 0:58-1:25', 4)
bullets(s, [
  'Stage 1 (Client Edge): Browser Canvas ELA + ICAO MRZ + Tesseract.js OCR (capped 3,000 chars) cuts VLM output tokens ~60%',
  'Stage 2 (3-Tier AI Failover): Gemini 2.5 Flash -> Groq Llama 4 Scout (500+ tps) -> Cloudflare Workers AI LLaVA-1.5',
  'Stage 3 (Triple-RAG + Live OSINT): Contextual GCC/ILO Law RAG + Agency-Kafil Graph RAG + 6-Source OSINT (GLEIF, RDAP, DoH, Wikidata, OSM, FX)',
  'Stage 4 (5 Streamable HTTP MCP Servers, 18 Endpoints): probashi-mcp, auth-mcp, notify-mcp, welfare-mcp, content-mcp',
  'Infrastructure: React 19 + Vite 8 + Tailwind v4 on Cloudflare Pages (28 prerendered routes) + Workers + R2 + Firebase RBAC',
])

// 5. 60s Live Proof & 4-Role Ecosystem
s = slide('60-Second Proof & 4-Role RBAC Ecosystem', '05 · LIVE DEMO & ECOSYSTEM (/DEMO) · 1:25-1:50', 5)
bullets(s, [
  'Fraud Trap (PS-2026-8841): Risk 98/100, ELA 86/100, catches Driver->Cleaner swap, SAR 2,500->800 (-68%), Decision 166, +BDT 1.85L overcharge',
  'Clean Contract (Al-Madinah Logistics): Risk 4/100, 0 false positives, RL-1428 Trust Score 96/100',
  '4 RBAC Panels Live: Worker (/app, /audit, /vault, /cases), Family (/family), Embassy EOC (/eoc), Super Admin (/admin)',
  '23 Complete Editable Figma UI Screens: https://www.figma.com/design/orynuKiu2kb6yBMXXZ1T31',
  'Transparent note: /demo uses synthetic rule-based benchmark scoring (50/50 Triple-RAG assertions passing)',
])

// 6. Business Model & Global Readiness (20%)
s = slide('Free Core for Workers · Bank Bounty & EU CSDDD SaaS', '06 · BUSINESS MODEL & GLOBAL READINESS (20%) · 1:50-2:15', 6)
s.addTable([
  ['Revenue Stream', 'Target Customer', 'Pricing Model', 'Scale Potential'],
  ['1. Bank / MFS Remittance Bounty', 'Bangladeshi Banks / MFS', 'BDT 300-500 / verified acct', '2L migrants/yr -> BDT 6-10 Cr'],
  ['2. Agency & EU CSDDD SaaS', 'Ethical Agencies & Global Buyers', 'BDT 15k-40k / month', '120 agencies -> ~BDT 19.5L MRR'],
  ['3. Premium Audit Micro-Fee', 'B2C Urgent Verification', 'BDT 299 / forensic report', '~BDT 3 AI cost -> ~98% gross margin'],
], { x: 0.6, y: 1.75, w: 12.1, fontSize: 14, border: { pt: 1, color: RULE }, fill: { color: PAPER2 }, color: INK, valign: 'middle' })
s.addText('Bangladesh Bank Remittances: FY24 $23.91B -> FY25 $30.33B -> FY26 $35.56B (+17.25% YoY). Current status: Free Pre-Revenue Pilot (BDT 0 realized).', { x: 0.6, y: 5.15, w: 12.1, h: 0.7, fontSize: 14, color: EMERALD, bold: true })

// 7. Real-World Impact & Ethical AI (20%)
s = slide('Responsible AI Safeguards, 9/9 OWASP & PDPA 2026', '07 · REAL-WORLD IMPACT & ETHICAL AI (20%) · 2:15-2:35', 7)
bullets(s, [
  'Anti-Hallucination Grounding: Every flag cites exact labor statutes (KSA Art. 38/90/109, Decision 166) + 16135 human escalation',
  'Bangladesh PDPA 2026 (Act No. 63): Full processor disclosures (Gemini, Groq, Cloudflare, Firebase), cross-border notice & 7-day erasure on /privacy',
  '9/9 OWASP Pass: RS256 Firebase JWT (Google JWKS), owner-scoped R2 keys, SSRF blocking (127.0.0.1 / metadata IP), anchored SQLi regex defense',
  'Standards: OpenAPI 3.1 (v2.0.0) + RFC 9116 /.well-known/security.txt + honest Live vs Beta vs Planned labels',
])

// 8. Scalability (10%)
s = slide('Scaling From Bangladesh to 168M Global Migrant Workers', '08 · SCALABILITY & GLOBAL EXPANSION (10%) · 2:35-2:48', 8)
bullets(s, [
  'Global Market (World Bank / IOM): 168M international migrant workers, $685B LMIC remittances ($905B total, exceeding FDI + ODA)',
  'Config-Driven Scaling: 195-country diplomatic directory + 14-corridor JSON statute rulepacks (EU migration +46% in H1 2026)',
  'Phase 1 (Live): Bangladesh corridors on zero-ops Cloudflare Edge (28 prerendered routes + PWA)',
  'Phase 2 (6-12 Mo): WhatsApp Cloud Bot, Bank Bounty API, Offline Embassy Ollama + Qwen2.5',
  'Phase 3 (12-24 Mo): MIT open-source expansion across India, Nepal, Pakistan, Philippines & Indonesia',
])

// 9. Verified Engineering & QA Scorecard
s = slide('Shipped & Verified: Automated Tests, SEO & Speed', '09 · PRODUCTION PROOF & QA · 2:48-2:55', 9)
bullets(s, [
  '30 / 30 Automated Live Smoke Tests Passing (tools/smoke-test.mjs on probashi-shield.equisaas-bd.com)',
  '50 / 50 Triple-RAG Benchmark Assertions Passing (100.0% accuracy, tools/test-rag-audit.mjs)',
  'Hallmark Design System: 0 FAIL, 0 REFLEX, 0 WARN; 2.08 MB dead fonts & hero images optimized',
  'Top-Tier SEO / GEO / AEO: Custom domain canonicals, llms.txt, JSON-LD SearchAction/FAQPage/HowTo, centered 1200x630 & 1080x1080 OG cards',
])

// 10. Team CLYBo & The Ask
s = slide('Team CLYBo: Safeguarding Every Migrant Before Takeoff', '10 · TEAM & THE ASK · 2:55-3:00', 10)
s.addTable([
  ['Member', 'Role', 'Location'],
  ['Jannatul Nayeem', 'Team Lead · Architecture, AI Mesh & Security', 'BD (Physical)'],
  ['Sanzida Rahman', 'Product / UX Lead · Bangla UX & Figma System', 'BD (Female)'],
  ['Abdul Awal Ibn Rafi', 'Full-Stack Developer · React 19 & Firebase', 'BD (Physical)'],
  ['Omar Faruk Sajid', 'SEO, GEO & Growth Strategist', 'BD (Virtual)'],
  ['Abu Bakr Siddiq', 'Visual Media & 180s Pitch Production', 'BD (Physical)'],
  ['Rakibul Islam', 'NRB Domain Expert · Saudi Corridor', 'KSA (NRB)'],
], { x: 0.6, y: 1.65, w: 7.4, fontSize: 12.5, border: { pt: 1, color: RULE }, fill: { color: PAPER2 }, color: INK, valign: 'middle' })
s.addText('THE ASK\n\n1. Official BMET / MoFA verification data MoU\n2. 1 Bank Remittance pilot + 1 Embassy EOC pilot\n3. Seed grant for verification ops\n\nPrimary: probashi-shield.equisaas-bd.com\nMirror: probashi-shield.pages.dev', { x: 8.3, y: 1.65, w: 4.4, h: 4.6, fontSize: 13.5, color: NAVY, fill: { color: PAPER2 }, margin: 16, valign: 'top' })

p.writeFile({ fileName: join(root, 'docs', 'ProbashiShield_Pitch_Deck.pptx') }).then(() => console.log('Deck written: docs/ProbashiShield_Pitch_Deck.pptx'))
