# ProbashiShield AI - Product Requirements Document (PRD)

**Competition:** International AI Builders Congress 2026, CloudCamp BD  
**Track:** Idea to Unicorn (I2U)  
**Domain:** CivicSphere & FinSphere AI  
**Version:** 2.0 - Production MVP & Four-Device Overhaul Complete  
**Status:** **Live in Production & Verified**  
**Live Application:** [probashi-shield.pages.dev](https://probashi-shield.pages.dev)  
**API Endpoint:** [probashi-api.probashishield.workers.dev](https://probashi-api.probashishield.workers.dev)  
**GitHub Repository:** [github.com/nayeemlabs/probashi-shield-ai](https://github.com/nayeemlabs/probashi-shield-ai)  

---

## 1. Executive Summary & One-Liner

**ProbashiShield AI** is an autonomous AI legal guardian, diplomatic directory, and crisis-response platform for ~1.2 crore (12M+) Bangladeshi migrant workers. Across 26 routes, 200 live AI/fintech tools, and a 195-country diplomatic database, it detects contract fraud and wage suppression before departure via a browser-native Triple-RAG audit engine and serves as a 24/7 digital guardian post-arrival.

### 1.1 The Problem
- **Scale:** 11-12 lakh Bangladeshis migrate annually (primarily to Saudi Arabia, UAE, Qatar, Oman, Malaysia, and emerging corridors), spending over Tk 50,000 crore ($4.5B+) per year on migration expenses.
- **Deception & Fraud:** Over 60% of migrant workers report being cheated by middlemen (dalals). A worker verbally promised a "Private Driver" role at 2,500 SAR/month frequently lands abroad to find their official Arabic contract specifies "Cleaner" at 800 SAR/month.
- **Information Asymmetry:** Most migrant workers cannot read dense legal Arabic or English contracts before signing.
- **Post-Departure Blindness:** Once workers clear airport immigration, families and embassies lack structured telemetry on safety, wages, or diplomatic contacts until a crisis erupts.

### 1.2 Product Boundary (What We Are vs. What We Are Not)

| We ARE | We are NOT |
|---|---|
| An autonomous verification, welfare-telemetry, and crisis-response software platform | A recruitment or travel agency |
| A diagnostic/audit tool producing fact-based reports with legal citations | A visa processor, passport issuer, or law firm |
| A voice-first, Bangla-default, four-device responsive web platform | A heavy native app requiring large downloads |

> **Legal Positioning:** ProbashiShield operates analogously to a medical diagnostic laboratory: it issues a fact-based audit report with statutory legal citations (KSA Labor Law, UAE/Qatar labor statutes, Bangladesh Emigration Act 2013) and database reference checks so workers can confront fraudulent brokers before departure.

---

## 2. Team Structure & Pre-Judgment Eligibility (+7 Points)

The ProbashiShield team spans engineering, product design, growth, media production, and Gulf domain expertise:

| Member | Role | Mode | Diversity / Bonus |
|---|---|---|---|
| **Jannatul Nayeem** | Team Lead | Physical (In-person, BD) | Core Leadership |
| **Sanzida Rahman** | Product / UX Designer | Virtual (Online, BD) | **Female Member (+1)** |
| **Abdul Awal Ibn Rafi** | Full-Stack Developer | Physical (In-person, BD) | Engineering Lead |
| **Omar Faruk Sajid** | SEO & Growth Strategist | Virtual (Online, BD) | Distribution & Search |
| **Abu Bakr Siddiq** | Jr. Video Editor & Designer | Physical (In-person, BD) | Visuals & Media Production |
| **Rakibul Islam** | Domain Expert (Saudi Arabia) | Virtual (Online, KSA) | **NRB Member (+1)** |

**Pre-Judgment Scoring Bonus:**
- Team Size: 6 members (Cap 5 pts) -> **+5 pts**
- NRB Member Bonus: Rakibul Islam (KSA) -> **+1 pt**
- Female Member Bonus: Sanzida Rahman -> **+1 pt**
- **Total Eligibility Bonus:** **+7 pts**

---

## 3. Core Implemented Features (Production Reality v2.0)

### 3.1 26 Routes Across Four Responsive Device Tiers
Every route implements the locked **Hallmark Specimen** design system layered with **UI/UX Pro Max** rules (`Mobile < 768px`, `Tablet 768px-1023px`, `Laptop 1024px-1600px`, `Desktop > 1600px`), defaulting to **Bangla (`ps_lang_v2 = 'bn'`)** with Bangla numerals (`০-৯`) and **Light mode (`ps_theme_v2 = 'light'`)** with instant `বাংলা | EN` and `দিন | রাত` toggles:
- **Public Discovery & Verification:** `/`, `/demo` (60-second zero-login demo), `/jobs` (ILO C181 direct-hire portal), `/tools` (200 live capabilities + 195-country hub), `/verify` (zero-login QR, Escrow `ESC-*`, CSDDD, and RL verifier), `/agency` (6-source OSINT + BMET 3-tier registry), `/laws` (Gulf labor law corpus, Arabic voice cards, 2.5% remittance calculator), `/business-model`, `/docs`, `/opensource`, `/privacy` (PDPA 2026), `/terms`, `/login`, `/register`, `/auth` (redirect to `/login`), and `404.html`.
- **Auth-Protected Workspaces:** `/audit`, `/family`, `/eoc`, `/vault`, `/app`, `/onboarding`, `/cases`, `/console`, `/admin`, `/admin/docs`, `/settings`.

### 3.2 Pre-Departure Contract & Visa Audit (`/audit` & `/demo`)
- **Browser-Native ELA Forensics:** Re-compresses uploaded JPEG images via HTML5 Canvas (`q=0.90`), computes per-pixel differences, and renders an amplified heatmap exposing whiteouts, altered salary digits, and spliced stamps.
- **Client-Side OCR (Tesseract.js):** Extracts Arabic (`ara`) and English (`eng`) text locally in-browser inside an isolated `vendor-ocr` chunk.
- **Triple-RAG Engine (`web/src/lib/rag.ts`):**
  1. *Contextual RAG:* Searches Gulf and Bangladeshi statutory labor law (KSA Labor Law Articles 38, 58, 90 WPS, 109, Decision 166, BD Emigration Act 2013).
  2. *Graph RAG:* Resolves sponsor / kafil and recruiting agency against trust scores (`0-100`) and complaint histories.
  3. *Discrepancy Engine:* Compares broker verbal promises against contract text, computing wage deficit percentages, overall risk score (`0-100`), and severity (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
- **Bangla Voice Summary:** Web Speech API (`bn-BD`) speaks an actionable summary for low-literacy workers.

### 3.3 200 Live Tools & 195-Country Diplomatic Directory (`/tools` & `/eoc`)
- **200 Live Capabilities (`workers/api/src/capabilities_200.ts`):** 10 operational pillars x 20 live tools covering contract forensics, escrow calculations, pocket visa checks, passport MRZ validation, migration debt planners, and embassy dossiers.
- **195-Country Diplomatic DB (`workers/api/src/global_db.ts`):** Complete coverage of 195 sovereign countries (61 resident Bangladesh missions + 134 concurrent missions) with emergency dial numbers, currency floors, BMET fee ceilings, and statute references.

### 3.4 Agency, Family, Embassy EOC & Admin Portals (`/agency`, `/verify`, `/family`, `/eoc`, `/admin`)
- **3-Tier BMET & 6-Source OSINT (`/agency`, `/verify`):** Combines BMET pilot profiles (Green `RL-1428` 96/100, Amber `RL-0892`, Red unregistered) with live GLEIF, RDAP, DNS, Wikidata, Wikipedia, and OpenStreetMap checks, plus instant zero-login verification at `/verify`.
- **Family Telemetry (`/family`) & Embassy EOC (`/eoc`):** Real-time Firestore check-in indicators (`সব ঠিক আছে`, `খোঁজ দরকার`, `জরুরি`) and GPS-tagged SOS incident dossiers with severity scoring (`0-100`).
- **Super Admin (`/admin`):** Live Cloudflare R2 storage telemetry (`probashi-contracts`) and platform analytics.

---

## 4. AI, Cloud & Compliance Stack

| Layer | Implemented Technology | Production Function |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 | Cloudflare Pages (`probashi-shield`), 26 prerendered static HTML routes |
| **Serverless API** | Cloudflare Workers (`probashi-api`) | RS256 JWT verification, 200 tools, 195-country DB, 6-source OSINT, AI routing |
| **Object Storage** | Cloudflare R2 (`probashi-contracts`) | Private owner-scoped storage (`contracts/{uid}/...`) with zero egress fees |
| **Database & Auth** | Firebase Authentication + Cloud Firestore | RS256 token auth and RBAC security rules (`firestore.rules`) |
| **Primary Vision AI** | Google Gemini 2.5 Flash | Multimodal Arabic/English contract parsing and structured extraction |
| **Secondary Vision AI** | Groq Llama-4 Scout 17B | High-speed secondary fallback via OpenAI-compatible endpoint |
| **Edge AI Fallback** | Cloudflare Workers AI (`@cf/llava-hf/llava-1.5-7b-hf`) | Zero-egress on-network fallback |
| **Privacy & Legal** | Bangladesh PDPA 2026 (`Act No. 63 of 2026`) | 8 full disclosures on `/privacy`, PII minimization, self-service erasure |

---

## 5. Verification & Benchmark Results

- **Triple-RAG Audit Suite (`tools/test-rag-audit.mjs`):** **50 PASSED, 0 FAILED (100.0% Pass Rate)** across 8 test suites covering `contract-fraudulent.html` (98/100 HIGH RISK, 7 planted frauds), `contract-clean.html` (4/100 LOW RISK, 0 false positives), `visa-mismatch.png`, `broker-chat.html`, `ecr-passport.html`, and `agency-badges.html`.
- **Design & Copy Integrity:** Hallmark `sloplint.mjs --genre editorial` passes with `0 FAIL` and `0 REFLEX`; zero em-dashes and zero emojis across source and docs.
- **Four-Device Responsive Verification:** Verified across `375x812` (Mobile), `834x1194` (Tablet), `1366x768` and `1600x900` (Laptop), and `1920x1080` (Desktop) with zero horizontal overflow.

---

## 6. Business Model & Roadmap

- **Worker Forever-Free Pledge:** Core safety audits, 200 tools, and 195-country directory access remain **BDT 0** for migrant workers.
- **Monetization Architecture (Pilot Stage Disclosure: Realized Revenue BDT 0):**
  - **B2B2C Bank Bounty:** BDT 300-500 per verified remittance bank/MFS account opened.
  - **B2C Micro-Payment:** BDT 299 for verified bilingual QR dossiers and downloadable advisory packs.
  - **B2B Agency SaaS:** 90-day pilot BDT 0, followed by BDT 15,000-40,000/month for bulk compliance audits and trust badges (>98-99% gross margin).
- **Roadmap:**
  - **Phase 0 (Complete):** Live 26-route platform, 200 tools, 195-country DB, Hallmark Specimen four-device UI, PDPA 2026 disclosures, `deploy.sh` + `deploy.ps1`, 50/50 RAG benchmark.
  - **Phase 1 (Q1 2027):** WhatsApp Business Cloud API integration for zero-install voice/photo check-ins.
  - **Phase 2 (Q2 2027):** Corridor expansion to Nepal, India, and the Philippines plus offline embassy edge inference.
  - **Phase 3 (Q3 2027):** Institutional API licensing for BMET, MoFA, and commercial remittance banks.
