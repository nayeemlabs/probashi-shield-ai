# Submission Form - Ready-to-Paste Content
# Idea to Unicorn - Preliminary Submission (Deadline: Nov 20, 2026, 5:59 PM UTC)
# Copy each block into the matching form field.

=================================================================
## PROJECT INFO
=================================================================

**Project Name:**
ProbashiShield AI (প্রবাসীশিল্ড এআই)

**Elevator Pitch:**
Autonomous AI legal guardian and crisis-response network for 1.2 crore Bangladeshi migrant workers: audits Arabic employment contracts before departure across 26 routes and 200 live tools, indexes 195-country diplomatic missions, monitors welfare, and dispatches GPS-tagged embassy rescue dossiers in Bangla.

**Public Summary:**
ProbashiShield AI (v2.0) is an autonomous migrant-worker protection platform built with React 19, Cloudflare Pages/Workers/R2, Firebase Auth/Firestore, and a 3-tier Vision AI + Triple-RAG mesh. Across 26 prerendered routes, 200 live capabilities (/tools), and a 195-country diplomatic mission directory (/eoc, /tools), a worker uploads or photographs an Arabic contract or visa; browser-native ELA photo forensics and Tesseract.js OCR extract the real salary, profession, and hidden clauses in seconds, cross-check BMET agency and kafil records plus 6-source live OSINT, and return a Bangla voice summary plus a statutory audit report. Designed in the Hallmark Specimen + UI/UX Pro Max system across four responsive device tiers (Mobile < 768px, Tablet 768px-1023px, Laptop 1024px-1600px, Desktop > 1600px) with Bangla and Light mode defaults and Bangladesh PDPA 2026 (Act No. 63 of 2026) compliance.

**Domain:** CivicSphere & FinSphere AI
**Challenge:** Idea to Unicorn - Preliminary Submission
**Team:** CLYBo (6 members, +7 pre-judgment bonus points)

=================================================================
## PROBLEM STATEMENT
=================================================================

Every year 11-12 lakh Bangladeshis spend Tk 3-8 lakh each (~Tk 50,000 crore total) to migrate to Gulf and Malaysian corridors. Over 60% encounter broker fraud: promised professions and salaries verbally ("driver, SAR 2,500") differ from the printed Arabic contract ("cleaner, SAR 800"). Migrants are largely semi-literate in legal Arabic and English and lack an accessible tool to verify documents before signing. After departure, families receive no structured welfare telemetry, and exploitation, wage theft, or passport confiscation go undetected until crisis. Existing portals act only after departure and cannot read contracts or verify sponsors live. The gap is a pre-departure forensic verification layer combined with a 195-country diplomatic directory, 200 migrant protection tools, and continuous post-arrival telemetry in Bangla.

=================================================================
## SOLUTION DESCRIPTION
=================================================================

ProbashiShield AI is a verification, welfare-telemetry, and crisis-response software platform (explicitly not a travel or recruiting agency). Pipeline: (1) Worker uploads a contract or visa image/PDF in the web app (/audit or zero-login /demo); client-side Tesseract.js OCR (Arabic + English) and HTML5 Canvas ELA image forensics run locally in-browser before upload. (2) Cloudflare Worker (`probashi-api`) stores private files in owner-scoped Cloudflare R2 (`probashi-contracts`) and coordinates a 3-tier AI chain (Google Gemini 2.5 Flash -> Groq Llama-4 Scout 17B -> Cloudflare Workers AI LLaVA 1.5 7B), feeding the TypeScript Triple-RAG engine (Contextual RAG over Gulf/BD labor statutes + Graph RAG over BMET/kafil records + Discrepancy Engine) to produce a Bangla audit report, risk score (0-100), and Web Speech API spoken Bangla advisory. (3) Live 6-source OSINT (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OpenStreetMap) on /agency, zero-login QR/Escrow/RL checks on /verify, 200 live tools on /tools, and a 195-country diplomatic mission directory on /eoc and /tools. (4) Family telemetry (/family), Embassy EOC rescue dossiers (/eoc), and Bangladesh PDPA 2026 compliance (/privacy). Business model: worker forever-free (BDT 0), bank/MFS verified-account bounties, B2C QR dossiers (BDT 299), and B2B agency SaaS (~98-99% gross margin).

=================================================================
## DATA LIFECYCLE (all fields)
=================================================================

**Data sources selected:** Statutory Gulf and Bangladesh labor law corpus (Triple-RAG), 195-country diplomatic and mission registry (`global_db.ts`), 6-source public OSINT APIs (GLEIF LEI, RDAP WHOIS, Cloudflare DNS, Wikidata, Wikipedia, OpenStreetMap), user-uploaded documents (contracts, visas, passports), BMET pilot agency/kafil records (Graph RAG), and ILO C181 direct-hire listings.

**Acquisition methods:** User upload (camera/PDF), direct public OSINT REST queries with SSRF validation, Firebase Firestore real-time telemetry, and planned WhatsApp Cloud API ingestion / BMET MCP connectors.

**Scrapers / crawlers used:** None. All data comes from official public APIs/OSINT endpoints, curated statutory JSON datasets, or user-submitted documents.

**MCP servers for data access:** `probashi-mcp` (`workers/api/src/mcp.ts`) exposing BMET license lookup, MoFA visa status, kafil complaint history, and Dhaka-EOC dossier submission interfaces (Phase-1 scaffolded alongside live public OSINT connectors).

**Parsers used:** Tesseract.js OCR (`ara+eng` traineddata in isolated chunk), HTML5 Canvas ELA pixel diffing, ICAO 9303 MRZ parser, and structured Gemini/Groq clause extraction.

**Formatters / converters:** Bangla Web Speech API (`bn-BD`) audio summary playback, print-optimized dossier layout, and bilingual `digits()` / `fmtNum()` numeral formatting (`০-৯` in `bn`, `0-9` in `en`).

**Formats handled:** JPEG, PNG, WebP, PDF (contracts/visas/passports), Arabic + English + Bangla text, JSON rulepacks, OpenAPI 3.1 YAML.

**Data cleaning & enrichment:** OCR confidence filtering, Arabic-to-Latin transliteration for profession matching, Bangla normalization, SHA-256 integrity hashing, and PII minimization prior to LLM inference.

**Schema validation:** TypeScript + Zod-style structured validation for audit extractions, capability inputs, and Firestore security rules (`firestore.rules`) enforcing `ownerId` and RBAC claims.

**Storage targets:** Cloudflare R2 (`probashi-contracts` private bucket), Firebase Firestore (structured audits, workers, SOS incidents, agency requests), Cloudflare KV (ephemeral rate-limit and OSINT TTL caches).

**Storage details:** R2 keys partitioned under `contracts/{uid}/{timestamp}-{filename}` served strictly via Worker RS256 JWT ownership checks; Firestore collections (`users`, `audits`, `workers`, `sosIncidents`, `agencyRequests`, `docsConfig`, `docsSections`, `team`, `features`) protected by RBAC rules.

**Visualization tools:** Custom React 19 + Tailwind CSS v4 Hallmark Specimen dashboards (`/family`, `/eoc`, `/agency`, `/admin`, `/tools`, `/docs`) with interactive bilingual charts (`InteractiveCharts.tsx`).

**Visualization details:** Real-time Firestore `onSnapshot` listeners for SOS incidents and family welfare status; Worker R2 telemetry gauges in `/admin`; four-device responsive grids across Mobile, Tablet, Laptop, and Desktop.

**Dashboards & reports:** Embassy EOC incident dashboard (`/eoc`), family welfare tracker (`/family`), BMET + OSINT agency hub (`/agency`), 200-tool workbench (`/tools`), zero-login verifier (`/verify`), and super admin storage dashboard (`/admin`).

**ML methods selected:** Multimodal LLM vision extraction, clause-level discrepancy detection, risk scoring heuristics (0-100), Contextual + Graph RAG retrieval, and client-side ELA image forensics.

**AI / ML details:** Google Gemini 2.5 Flash (primary vision), Groq Llama-4 Scout 17B (fast secondary vision fallback), Cloudflare Workers AI `@cf/llava-hf/llava-1.5-7b-hf` (edge fallback), Tesseract.js (`ara+eng` OCR), and Web Speech API (`bn-BD`).

**Non-AI analytics:** Upload funnel metrics, audit-status distribution, and R2 storage capacity telemetry via `/api/admin/stats`.

**Insights delivery:** Spoken Bangla audio advisory, color + icon + text triple-encoded audit report, statutory law citations, and GPS-tagged embassy EOC rescue dossiers.

**Orchestration:** Cloudflare Worker request pipeline (`workers/api/src/index.ts`) coordinating auth, SSRF checks, OSINT fan-out, and 3-tier AI failover; dual deployment automation (`deploy.sh` and `deploy.ps1`).

**Scheduling / triggers:** Planned n8n workflows and Cloudflare Worker crons for monthly welfare check-in scheduling and SOS severity escalation timers.

**Streaming / real-time:** Firestore `onSnapshot` listeners for live SOS incidents and family check-ins; instant live OSINT and 200-tool execution via Cloudflare Edge Workers.

**Outbound APIs:** Gemini `generateContent`, Groq `chat/completions`, Workers AI binding, Google JWKS certs, GLEIF, RDAP, Cloudflare DNS, Wikidata, Wikipedia, OpenStreetMap.

**Webhooks & exports:** Printable rescue dossier views, downloadable JSON labor-law rulepacks (`/opensource`), OpenAPI 3.1 spec (`/openapi.yaml`), and planned WhatsApp Cloud API inbound webhook.

**Embeddings / model serving:** Client + Worker TypeScript Triple-RAG over curated statutory corpus (`web/src/lib/rag.ts`) plus Workers AI edge inference; planned Ollama + Qwen2.5-14B for offline embassy nodes.

**Open-source data stack:** Tesseract.js, MIT-licensed core platform (`github.com/nayeemlabs/probashi-shield-ai`), planned Ollama, n8n, and Neo4j graph expansion.

**Data quality:** Dual-engine verification (local Tesseract OCR + Vision LLM), 50/50 automated ground-truth test suite (`tools/test-rag-audit.mjs`), Hallmark `sloplint.mjs` (`0 FAIL`, `0 REFLEX`), and 4-device viewport automation.

**Privacy & compliance:** Aligned with Bangladesh Personal Data Protection Act, 2026 (`Act No. 63 of 2026`) across 8 disclosures on `/privacy`: voluntary collection, zero broker sale, PII minimization, TLS 1.3 + HSTS, owner-scoped R2, Firestore RBAC, instant `/vault` and `/audit` self-service deletion, 7-business-day full account erasure (30-day backup rotation), and DPO contact (`privacy@probashishield.org`).

**Lineage & observability:** Audit records track `imageKey` -> R2 object, `engine` used, SHA-256/OCR metadata, and timestamps; Worker trace HUD (`BackendTraceHud.tsx`) and `/admin` expose live diagnostics.

**Cost & performance:** Built on free-tier cloud quotas (Cloudflare Pages/Workers/R2 10GB, Firebase Spark, Gemini/Groq/Workers AI); ~BDT 0.04-0.05 marginal compute per audit; static prerendering across all 26 routes (`tools/prerender.mjs`).

**Other data stack notes:** Ground-truth dataset `demo-docs/` contains 6 synthetic Gulf migration documents (`contract-fraudulent.html`, `contract-clean.html`, `visa-mismatch.png`, `broker-chat.html`, `ecr-passport.html`, `agency-badges.html`) plus `GROUND_TRUTH.md` verified by `tools/test-rag-audit.mjs` (50/50 PASS).

=================================================================
## AI DETAIL USAGE - LLMs / Models
=================================================================

**LLMs / Models used:**
- Google Gemini 2.5 Flash (primary multimodal vision + text contract analysis)
- Groq Llama-4 Scout 17B (ultra-fast secondary vision fallback)
- Cloudflare Workers AI LLaVA 1.5 7B (zero-egress edge fallback)
- Tesseract.js (`ara+eng` in-browser OCR engine)
- Planned: Ollama + Qwen2.5-14B edge mode, Whisper Large v3

**Prompt strategy text:**
Two-stage prompt chain. Stage 1 (OCR assist): Tesseract.js extracts raw Arabic/English text client-side and injects it into the vision prompt as verification context so the VLM checks against printed text rather than hallucinating dense tables. Stage 2 (structured extraction): requests Bangla and structured output fields (profession, salary + currency, duration, employer/kafil, suspicious clauses, LOW/MEDIUM/HIGH/CRITICAL risk + statutory rationale). Output is grounded against the Triple-RAG statutory corpus and `engine` tag is recorded per audit.

**Token optimization notes:**
Images are sent once to the primary engine; OCR hints are length-bounded; `max_tokens` is capped; 3-tier failover avoids retry storms; client-side ELA and OCR offload visual tampering and raw transcription from LLM tokens.

**LLM usage commentary:**
Gemini 2.5 Flash excels at dense Arabic legal tables and stamps; Groq Llama-4 Scout provides rapid automatic failover; Workers AI LLaVA guarantees an on-network zero-cost fallback path.

=================================================================
## RETRIEVAL & RAG
=================================================================

**Retrieval & RAG techniques:**
- Contextual RAG (statutory clauses carry legal article and corridor context)
- Semantic / clause-aware chunking (contract clauses mapped to labor statutes)
- Graph RAG / Knowledge Graph (agency RL -> kafil CR -> complaint history)
- Hybrid retrieval (deterministic + statutory keyword/rule matching over labor corpus)
- Discrepancy reconciliation (broker verbal promise vs. printed contract)

**RAG techniques used (count toward cap):** Contextual Retrieval, Semantic Chunking, GraphRAG, Hybrid Search, Discrepancy Verification = 5/5

**RAG architecture details:**
Three planes feed the audit output: (1) Contextual RAG over Gulf and Bangladesh labor law statutes (KSA Art. 38, 58, 90 WPS, 109, Decision 166, UAE Federal Decree-Law 33/2021, Qatar Law 14/2004, BD Emigration Act 2013); (2) Graph RAG over sponsor/agency trust scores and complaint records; (3) Discrepancy Engine comparing declared broker promises against extracted contract terms and calculating exact wage deficit percentages and risk scores (0-100).

=================================================================
## MCP SERVERS
=================================================================

**MCP servers we built:** `probashi-mcp` (`workers/api/src/mcp.ts`) exposing BMET license verification, MoFA visa status, kafil complaint history, and Dhaka-EOC dossier submission tools (Phase-1 scaffolded pending institutional MoU).
**MCP servers we used:** `probashi-mcp`, Cloudflare tooling, Firebase tooling = 3
**MCP transports used:** stdio (local dev), HTTP (Worker-facing) = 2
**MCP clients / hosts:** Local coding agents and Worker API boundary.
**MCP reuse / architecture notes:** Designed as a clean integration boundary so future live BMET/MoFA government APIs drop in without changing frontend workflows.

=================================================================
## WORKFLOW / AUTOMATION
=================================================================

**Workflow / automation engines:** Cloudflare Workers (`probashi-api`), deployment scripts (`deploy.sh` and `deploy.ps1`), GitHub Actions CI (`docs/ci-workflow.yml`), planned n8n welfare scheduler.
**Workflow automation tools:** Cloudflare Workers, GitHub Actions, n8n (planned) = 3.
**Workflow automation notes:** Automated frontend build + 26-route prerender + Cloudflare Pages + Firestore rules + Worker API deployment via both `deploy.sh` and `deploy.ps1`.

=================================================================
## LOCAL LLM / RUNTIME
=================================================================

**Local LLM runtimes:** Ollama (planned for embassy edge nodes) + Browser-native execution (Tesseract.js WASM + HTML5 Canvas ELA + TypeScript Triple-RAG + Web Speech API).
**Local / open-weight models:** Workers AI LLaVA-1.5-7B (live in production), planned Qwen2.5-14B-Instruct (Q4_K_M) and Whisper Large v3.

=================================================================
## AGENTIC / AI-DLC
=================================================================

**Agentic / AI-DLC process notes:**
Spec-first workflow documented in `docs/PRD.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/UI_UX_PLAN.md`, and `design.md`. Every release passes TypeScript typecheck, Vite build, 26-route prerendering (`tools/prerender.mjs`), 50/50 RAG audit testing (`tools/test-rag-audit.mjs`), Hallmark editorial `sloplint.mjs` (`0 FAIL`, `0 REFLEX`), zero em-dash/emoji checks, and 4-device viewport testing (`375px`, `834px`, `1366px`, `1600px`, `1920px`).

**Guardrails / safety / privacy:**
RS256 Firebase JWT verification via WebCrypto, owner-scoped R2 serving, Firestore RBAC (`owner`, `family`, `embassy`, `admin`), SSRF validation on external URLs, MIME/size whitelisting, PII minimization, explicit consent, and Bangladesh PDPA 2026 compliance (`/privacy`).

=================================================================
## FRONTEND / VISUAL AI
=================================================================

**Frontend design & engineering:**
Hand-built in React 19 + TypeScript + Vite 8 + Tailwind CSS v4 using the locked **Hallmark Specimen** design system (OKLCH warm oat paper, shield-emerald ink, passport emerald accent, Bodoni Moda / Geist / Noto Sans Bengali / Geist Mono, zero-radius architectural hairlines, severe motion) layered with **UI/UX Pro Max** accessibility, touch, layout, and performance rules across four explicit device breakpoints (`Mobile < 768px`, `Tablet 768px-1023px`, `Laptop 1024px-1600px`, `Desktop > 1600px`).

=================================================================
## BUILD PROVENANCE
=================================================================

**Frameworks & libraries:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Firebase SDK, Tesseract.js, Node.js.
**Deployment method:** `deploy.sh` and `deploy.ps1` deploying 26 prerendered routes to Cloudflare Pages (`probashi-shield`), `firestore.rules` to Firebase, and `probashi-api` to Cloudflare Workers.
**Context / design files:** `design.md`, `docs/PRD.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/UI_UX_PLAN.md`, `docs/figma-tokens.json`, Hallmark + UI/UX Pro Max skill guides.

=================================================================
## LINKS
=================================================================

**GitHub repo:** https://github.com/nayeemlabs/probashi-shield-ai
**Live custom domain:** https://probashi-shield.equisaas-bd.com
**Cloudflare Pages mirror:** https://probashi-shield.pages.dev
**Figma UI/UX Design (23 Screens):** https://www.figma.com/design/orynuKiu2kb6yBMXXZ1T31
**60-second zero-login demo:** https://probashi-shield.equisaas-bd.com/demo
**200 tools & 195-country hub:** https://probashi-shield.equisaas-bd.com/tools
**Documentation & pitch deck:** https://probashi-shield.equisaas-bd.com/docs
**Privacy & PDPA 2026 policy:** https://probashi-shield.equisaas-bd.com/privacy
**API endpoint:** https://probashi-api.probashishield.workers.dev
**OpenAPI 3.1 spec (v2.0.0):** https://probashi-shield.equisaas-bd.com/openapi.yaml
