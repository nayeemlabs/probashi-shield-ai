# ProbashiShield AI - Technical Architecture & System Design (v2.0)

**Version:** 2.0 - Production Architecture  
**Deployment Infrastructure:** Cloudflare Pages (`probashi-shield`, 26 prerendered routes) + Cloudflare Workers (`probashi-api`) + Cloudflare R2 (`probashi-contracts`) + Firebase (Auth & Firestore RBAC) + Multi-Tier AI Mesh  
**Automation & Sync:** `deploy.sh` (POSIX/Git Bash) and `deploy.ps1` (Windows PowerShell)

---

## 1. High-Level Architecture Diagram

```
+-----------------------------------------------------------------------------------------+
|                         CLIENT TIER: Cloudflare Pages (Global CDN)                      |
|   React 19 + TypeScript + Vite 8 + Tailwind CSS v4 [https://probashi-shield.pages.dev]  |
|   26 Prerendered Routes (25 named + 404.html) | Hallmark Specimen 4-Device Responsive   |
|                                                                                         |
|  +-----------------------+  +----------------------+  +------------------------------+  |
|  |  Browser Forensics    |  |  Client-Side OCR     |  |  Triple-RAG Engine           |  |
|  |  - HTML5 Canvas ELA   |  |  - Tesseract.js      |  |  - Contextual RAG            |  |
|  |  - JPEG q0.90 diff    |  |  - ara + eng models  |  |  - Graph RAG (Sponsor/Agency)|  |
|  |  - Tampering heatmap  |  |  - Isolated chunk    |  |  - Discrepancy Engine        |  |
|  +-----------------------+  +----------------------+  +------------------------------+  |
|                                                                                         |
|  +-----------------------------------------------------------------------------------+  |
|  |  Web Speech API (SpeechSynthesis) --> Dialect-Aware Bangla Audio Playback         |  |
|  +-----------------------------------------------------------------------------------+  |
+----------------------------------------+------------------------------------------------+
                                         |
                 HTTPS / Bearer Auth     |  Direct Firebase SDK
                 (Firebase ID Token)     |  (Auth State, Firestore Collections)
                                         |
                                         v
+-----------------------------------------------------------------------------------------+
|                    EDGE API TIER: Cloudflare Workers (probashi-api)                     |
|         [https://probashi-api.probashishield.workers.dev] (TypeScript Serverless)       |
|                                                                                         |
|  +-----------------------------------------------------------------------------------+  |
|  |  Security, Directories & Engines                                                  |  |
|  |  - RS256 Firebase JWT verification via WebCrypto crypto.subtle.verify             |  |
|  |  - Google JWK caching (JWKS endpoint with cache-control TTL)                      |  |
|  |  - File sanitization, SSRF guardrails & RBAC ownership enforcement                |  |
|  |  - 200 Live Capabilities Engine (capabilities_200.ts) & 195-Country DB (global_db)|  |
|  |  - 6-Source Live OSINT Aggregator (osint.ts) & MCP Connectors (mcp.ts)            |  |
|  +--------------------------------------+--------------------------------------------+  |
|                                         |                                               |
|         +-------------------------------+-------------------------------+               |
|         v                                                               v               |
|  +--------------+                                            +-----------------------+  |
|  | Cloudflare R2|                                            | Multi-Tier AI Vision  |  |
|  | Bucket       |                                            | Inference Mesh        |  |
|  | contracts/   |                                            +----------+------------+  |
|  | {uid}/{file} |                                                       |               |
|  +--------------+                                                       |               |
+-------------------------------------------------------------------------+---------------+
                                                                          |
                        +-------------------------------------------------+------------------------------+
                        v                                                 v                              v
          +---------------------------+                     +---------------------------+  +---------------------------+
          |  Primary Engine (Cloud)   |                     |  Secondary Engine (Groq)  |  |  Fallback Engine (Edge)   |
          |  Google Gemini 2.5 Flash  |                     |  Groq Llama-4 Scout 17B   |  |  Cloudflare Workers AI    |
          |  - Multimodal Vision      |                     |  - Ultra-low latency      |  |  - @cf/llava-hf/          |
          |  - Dense Arabic Analysis  |                     |  - OpenAI-compatible API  |  |    llava-1.5-7b-hf        |
          |  - RAG Knowledge Grounding|                     |  - Structured vision JSON |  |  - Zero egress, on-network|
          +---------------------------+                     +---------------------------+  +---------------------------+
```

---

## 2. Component Specifications

### 2.1 Frontend Client (`web/`)
- **Framework:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4.
- **Design System & Four-Device Architecture:**
  - Locked Hallmark Specimen palette (`web/src/tokens.css`, `web/src/base.css`, `web/src/index.css`) using OKLCH warm oat paper (`--color-paper`), shield-charcoal ink (`--color-ink`), and Bangladesh passport emerald accent (`--color-accent`), with Light mode (`ps_theme_v2`) and Bangla (`ps_lang_v2`) as initial defaults and full `দিন | রাত` / `বাংলা | EN` toggle parity.
  - Custom `@custom-variant laptop (@media (min-width: 1024px) and (max-width: 1600px));` and `@custom-variant desktop (@media (min-width: 1601px));` variants plus `@utility container` in `web/src/index.css` replace Tailwind's built-in `2xl:` (`1536px`) so `1600px` laptops remain in the Laptop tier (`--container: 1320px`) and Desktop hierarchy (`--container: 1520px`, `--gutter: 72px`, `65ch` prose measure) activates strictly at `>= 1601px`.
  - Four explicit layout tiers: Mobile (`< 768px`, thumb-zone bottom bar, single-column stacked cards, `44px+` touch targets), Tablet (`768px-1023px`, 2-column grids, split views), Laptop (`1024px-1600px`, proportioned above-the-fold hero, uncrowded top bar), and Desktop (`> 1600px`, expanded multi-column editorial hierarchy).
- **26 Prerendered Static Routes (`tools/prerender.mjs`):**
  - Generates 25 named HTML routes (`/`, `/demo`, `/jobs`, `/tools`, `/verify`, `/agency`, `/laws`, `/business-model`, `/docs`, `/opensource`, `/privacy`, `/terms`, `/login`, `/register`, `/audit`, `/family`, `/eoc`, `/vault`, `/app`, `/onboarding`, `/cases`, `/console`, `/admin`, `/admin/docs`, `/settings`) plus `404.html`.
  - `web/public/_redirects` maps `/auth /login 301` while unknown paths fall through to `404.html` with HTTP `404`.
- **Rollup Code-Splitting Optimization:**
  - `vendor-ocr`: Tesseract.js and WASM binaries isolated into a dedicated chunk.
  - `vendor-firebase`: Firebase Auth and Firestore SDK chunk.
  - `vendor-router`: React Router DOM chunk.
  - Lazy-loaded route pages via `React.lazy` and `Suspense` (`RouteSkeleton` in `web/src/App.tsx`).
- **Browser-Side Photo Forensics (ELA):**
  - Re-encodes uploaded images to JPEG at quality `0.90` via an offscreen HTML5 `<canvas>`.
  - Computes per-pixel absolute difference matrix: `Delta = |R1 - R2| + |G1 - G2| + |B1 - B2|`.
  - Amplifies differences by factor `6.0` and maps hot pixels (`Delta > 60`) onto an ELA heatmap canvas with tampering percentage score.
- **Bangla Speech Synthesis & Numerals:**
  - Implements browser `window.speechSynthesis` (`lang = 'bn-BD'`, `rate = 0.95`) for spoken Bangla summaries.
  - `digits()` and `fmtNum()` in `web/src/lib/prefs.tsx` ensure all scores, counts, fees, and dates render Bangla digits (`০-৯`) in `bn` mode and ASCII `0-9` in `en` mode.

### 2.2 Serverless Edge API & Directories (`workers/api/`)
- **Runtime:** Cloudflare Workers (`probashi-api`) running V8 isolates at 300+ edge locations worldwide.
- **Token Verification:**
  - Fetches and caches Google's public JWKs (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`).
  - Imports the matching `kid` JWK and verifies the RS256 signature using WebCrypto `crypto.subtle.verify`.
  - Validates `iss` (`https://securetoken.google.com/probashi-shield`), `aud`, `sub`, and expiration timestamps.
- **Cloudflare R2 Bucket Binding (`probashi-contracts`):**
  - S3-compatible private object storage with zero egress fees.
  - Keys partitioned by user UID: `contracts/{uid}/{timestamp}-{filename}` with owner/admin-only streaming and SHA-256 integrity hashing.
- **200 Live Capabilities Engine (`workers/api/src/capabilities_200.ts`):**
  - 10 operational pillars x 20 executable migrant-protection tools = 200 live tools exposed on `/tools` (`GlobalToolsWorkbench.tsx`), including contract forensics, escrow calculations, pocket visa checks, passport MRZ validation, and embassy dossier builders.
- **195-Country Diplomatic & Labor Directory (`workers/api/src/global_db.ts`):**
  - Structured database of 195 sovereign countries covering 61 resident Bangladesh diplomatic missions and 134 concurrent missions, emergency dials, currency floors, BMET fee ceilings, passport custody statutes, and OSINT connectors powering `/eoc` and `/tools`.
- **6-Source OSINT & MCP Connectors (`osint.ts`, `mcp.ts`, `ai_suite.ts`, `unicorn.ts`):**
  - Queries public GLEIF LEI, RDAP WHOIS, Cloudflare DNS, Wikidata, Wikipedia, and OpenStreetMap registries with SSRF protections, plus ILO C181 direct-hire job matching and IVR routing.

### 2.3 Multi-Tier AI Vision Mesh
The worker coordinates a 3-tier fallback strategy to guarantee high uptime and rapid responses:
1. **Tier 1 (Primary) - Google Gemini 2.5 Flash:** Handles dense Arabic typography, cursive stamps, and multi-column tables, enriched with Tesseract.js OCR hints and grounded in Gulf Labor Law statutes.
2. **Tier 2 (Secondary) - Groq Llama-4 Scout 17B (`meta-llama/llama-4-scout-17b-16e-instruct`):** High-throughput vision fallback answering automatically if Gemini hits rate limits or transient errors.
3. **Tier 3 (Edge Fallback) - Cloudflare Workers AI (`@cf/llava-hf/llava-1.5-7b-hf`):** On-network zero-egress inference running on Cloudflare GPUs.

---

## 3. The Triple-RAG Engine (`web/src/lib/rag.ts`)

The Triple-RAG system executes in TypeScript across the client and worker layers:

```
                                  TRIPLE-RAG ENGINE
                                          |
         +--------------------------------+--------------------------------+
         v                                v                                v
  CONTEXTUAL RAG                      GRAPH RAG                   DISCREPANCY ENGINE
+-------------------------+    +-------------------------+   +-----------------------------+
| Statutory Labor Corpus  |    | Knowledge Graph Entities|   | Broker Promise vs Contract  |
| - KSA Art 38 (Job Match)|    | - Agency BMET Registry  |   | - Profession mismatch check |
| - KSA Art 58 (Consent)  |    | - Sponsor CR Database   |   | - Salary deficit calculation|
| - KSA Art 90 (WPS)      |    | - Trust Scores (0-100)  |   | - 5 illegal clause mappings |
| - KSA Art 109 (Leave)   |    | - Complaint History     |   | - Overall Risk (0-100)      |
| - Decision 166 (Passport|    | - Regulatory Status     |   | - Categorical Risk Level    |
| - BD Emigration Act 2013|    +-------------------------+   +-----------------------------+
+-------------------------+
```

### 3.1 Corpus & Legal Citations
- **KSA Labor Law Article 38:** Prohibits employing a worker in a profession different from the work permit.
- **KSA Labor Law Article 58:** Unilateral transfer or reassignment without written consent is void.
- **KSA Labor Law Article 90 & WPS Regulations:** Wages must be paid unconditionally via electronic bank transfer on the agreed due date.
- **KSA Labor Law Article 109:** Minimum 21-30 days fully paid annual leave with round-trip economy airfare.
- **Council of Ministers Decision 166:** Confiscation of worker passport or residency card (Iqama) carries up to 20,000 SAR fine.
- **Bangladesh Emigration Act 2013 (Section 19/20):** Unregistered broker fees exceeding statutory ceilings are punishable criminal offenses.

---

## 4. Bangladesh PDPA 2026 Compliance & Security Controls

Aligned with Bangladesh **Personal Data Protection Act, 2026 (Act No. 63 of 2026)** and documented publicly on `/privacy`:
- **Transport & Storage Security:** HSTS + TLS 1.3 in transit, owner-scoped R2 object serving, Firestore RBAC (`firestore.rules`), RS256 JWT verification, SHA-256 integrity hashing, and SSRF validation.
- **PII Minimization & Local Processing:** Canvas ELA and Tesseract.js OCR execute locally in-browser; PII is minimized before external AI calls.
- **Retention & Erasure:** Self-service instant deletion in `/vault` and `/audit`; KV cache TTL expiry within 24 hours; R2 90-day lifecycle expiry rollout; full account erasure within 7 business days (backup rotation within 30 days) via `/settings` or `privacy@probashishield.org`.

---

## 5. API Specification (OpenAPI 3.1)

The OpenAPI 3.1 specification is maintained in `api/openapi.yaml` and served publicly at `/openapi.yaml` (`web/public/openapi.yaml`, `web/public/docs/openapi.yaml`). Core endpoints include:

| Method | Endpoint | Authorization | Description |
|---|---|---|---|
| `POST` | `/api/upload` | Bearer (Firebase JWT) | Uploads contract image/PDF to Cloudflare R2 |
| `GET` | `/api/file/{key}` | Bearer (Firebase JWT) | Streams owned contract object from R2 |
| `POST` | `/api/analyze` | Bearer (Firebase JWT) | Performs multimodal AI analysis + RAG grounding |
| `GET` | `/api/admin/stats` | Bearer (Admin JWT) | Returns real-time R2 object counts and storage stats |
| `GET/POST` | `/api/tools/*` | Public / Bearer | Executes 200 capability tools and 195-country lookups |
| `POST` | `/api/osint/*` | Public / Bearer | Aggregates 6-source public registry checks |

---

## 6. Deployment & Automated Verification Suite

### 6.1 Dual Deployment Scripts (`deploy.sh` & `deploy.ps1`)
Both `deploy.sh` (bash for Linux/macOS/Windows Git Bash) and `deploy.ps1` (PowerShell) run the identical 5-stage pipeline:
1. Build frontend (`tsc -b && vite build && node ../tools/prerender.mjs` generating 26 static HTML routes).
2. Commit and push to `origin/main` (unless `--skip-git` / `-SkipGit`).
3. Deploy `web/dist` to Cloudflare Pages (`probashi-shield`).
4. Deploy `firestore.rules` to Firebase project `probashi-shield`.
5. Deploy Cloudflare Worker (`workers/api`, `probashi-api`).

### 6.2 Triple-RAG Audit Suite (`tools/test-rag-audit.mjs`)
```powershell
node tools/test-rag-audit.mjs
```
Validates **50 test cases across 8 suites** (Contextual RAG statutory retrieval, Graph RAG sponsor/agency resolution, `contract-fraudulent.html` 7 planted frauds, `contract-clean.html` 0 false positives, `broker-chat.html`, `ecr-passport.html`, and `agency-badges.html`): **50 PASSED, 0 FAILED (100.0% Pass Rate).**
