# ProbashiShield AI - Interactive Demo Walkthrough & Script (v2.0)

**Target Platform:** [probashi-shield.pages.dev](https://probashi-shield.pages.dev) (26 prerendered routes)  
**Target Audience:** Competition Judges, Labor Attaches, NGOs, and Prospective Partners  
**Benchmark Suite:** [`demo-docs/`](file:///c:/Users/AI/Documents/CLYBo/demo-docs/) & [`tools/test-rag-audit.mjs`](file:///c:/Users/AI/Documents/CLYBo/tools/test-rag-audit.mjs)  

---

## 1. Demo Overview & Ground Truth Documents

The repository contains 6 realistic, production-grade test documents generated according to bilateral Gulf migration standards:

| Doc # | Filename | Description & Planted Elements | Expected Outcome |
|---|---|---|---|
| **Doc 1** | `contract-fraudulent.html` | Saudi WPS Bilingual Contract with 7 planted frauds: Driver-to-Cleaner profession switch, 2,500-to-800 SAR wage suppression with whiteout tampering, 5 illegal clauses, extortionate fee. | **Risk Score: 98/100 (HIGH RISK)** - 5/5 statutory violations flagged |
| **Doc 2** | `contract-clean.html` | Compliant Control Contract: Private Driver, 2,200 SAR basic + 300 SAR food, full statutory compliance. | **Risk Score: 4/100 (LOW RISK)** - 0 false positives |
| **Doc 3** | `visa-mismatch.png` | Saudi MOFA Work Visa: Stamped with Enjaz code `911201` (Cleaner) directly contradicting broker promise. | **Risk Score: 95/100 (HIGH RISK)** |
| **Doc 4** | `broker-chat.html` | WhatsApp deception dialogue between worker Shafiqul and broker Hasan Dalal demanding Tk 3,50,000 fee. | **Risk Score: 92/100 (HIGH RISK)** - Section 19/20 violation |
| **Doc 5** | `ecr-passport.html` | Bangladesh Passport bio-page with ECR clearance stamp and ICAO 9303 MRZ lines. | **Clearance Required** - BMET mandate |
| **Doc 6** | `agency-badges.html` | BMET 3-Tier Agency Registry: Green (RL-1428, 96/100), Red (Unregistered), Amber (RL-0892, 54/100). | **Verified Tiering** |

---

## 2. Live Demo Script (Step-by-Step)

### Step 1: Landing Page, Hallmark Specimen & Four-Device Tiers (`/`)
1. Navigate to [probashi-shield.pages.dev](https://probashi-shield.pages.dev).
2. Confirm initial defaults: **Bangla (`bn`, numerals `০-৯`)** and **Light mode (`light`, warm oat paper + passport emerald)**.
3. Toggle `বাংলা | EN` and `দিন | রাত` to show full bilingual and day/night parity across the editorial Specimen UI.
4. Resize or inspect across the four dedicated responsive tiers: Mobile (`< 768px` thumb-zone bottom bar), Tablet (`768px-1023px` 2-column grids), Laptop (`1024px-1600px` proportioned above-the-fold hero), and Desktop (`> 1600px` expanded editorial composition).
5. Click **"৬০-সেকেন্ড লাইভ ডেমো"** (`/demo`) for instant zero-login inspection or **"ফ্রি অডিট চালান"** (`/audit`).

### Step 2: Zero-Login 60-Second Judge Demo (`/demo`) & Forensic Contract Audit (`/audit`)
1. On `/demo`, run the interactive synthetic contract profiles without logging in, or sign in to `/audit` via Google OAuth / email.
2. Upload `demo-docs/contract-fraudulent.html` (or screenshot).
3. **Show Forensic Heatmap (ELA):** Client-side HTML5 Canvas Error Level Analysis highlights whiteout tampering over the basic salary box where `2,500` was altered to `800` (>15% tampering signal).
4. **Input Broker Verbal Promise:** Enter `"ড্রাইভারের কাজ, বেতন ২৫০০ রিয়াল"` (Driver job, 2,500 SAR salary) and run the audit.

### Step 3: Triple-RAG Audit Results & Bangla Audio
Within seconds, the audit report renders:
- **Risk Score:** `98 / 100 (CRITICAL FRAUD DETECTED)`.
- **Discrepancy Matrix:**
  - *Profession:* Actual **Cleaner** vs. Promised **Driver** (Violation of KSA Art. 38).
  - *Salary:* Actual **SAR 800** vs. Promised **SAR 2,500** (-68% wage deficit).
  - *Sponsor Resolution (Graph RAG):* Al-Bashaer Trading Est. (Trust Score: 23/100, wage-withholding history).
  - *Agency Verification:* Hasan Dalal (Unregistered / Red Tier).
- **Statutory Legal Findings:** KSA Art. 38 (profession switch), Art. 90 / WPS (deferred salary), Art. 109 (leave ban), Decision 166 (passport confiscation), and BD Emigration Act 2013 (extortionate fee).
- **Bangla Audio Playback:** Click the voice summary button to hear natural Bangla (`bn-BD`) guidance via Web Speech API.

### Step 4: 200 Live Tools, 195-Country Directory & Zero-Login Verifier (`/tools`, `/verify`, `/agency`)
1. Open `/tools` to demonstrate **200 live AI and fintech tools** across 10 pillars plus the **195-country diplomatic mission & labor-law directory** (61 resident + 134 concurrent Bangladesh missions).
2. Open `/verify` to demonstrate **1-second zero-login verification** of Escrow references (`ESC-*`), EU CSDDD supply-chain audits (`CSDDD-*`), and BMET RL licenses (`RL-1428`).
3. Open `/agency` to show BMET 3-tier profiles combined with **6-source live public OSINT** (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OpenStreetMap).

### Step 5: Family Telemetry, Embassy EOC & Privacy Governance (`/family`, `/eoc`, `/privacy`, `/admin`)
1. Open `/family` to display real-time check-in telemetry (`সব ঠিক আছে`, `খোঁজ দরকার`, `জরুরি`).
2. Open `/eoc` to show the Embassy Emergency Operations Center with GPS-tagged SOS rescue dossiers and 195-country mission lookup.
3. Open `/privacy` to verify full **Bangladesh PDPA 2026 (`Act No. 63 of 2026`)** disclosures (8 sections, DPO contact, retention, and erasure timelines).
4. Open `/admin` as administrator to view live Cloudflare R2 (`probashi-contracts`) telemetry.

---

## 3. Automated Benchmark Verification (Command Line)

Run the automated test harness from the repository root:

```powershell
node tools/test-rag-audit.mjs
```

**Expected Output:**
```
> Test Suite 1: Contextual RAG Retrieval (Labor Law Articles)
  [PASS] Article 38 (Profession Mismatch) retrieved
  [PASS] Article 90 (WPS Unconditional Wages) retrieved
  [PASS] Article 109 (Annual Leave & Ticket) retrieved
  [PASS] Decision 166 (Passport Confiscation Ban) retrieved
  [PASS] Bangladesh Emigration Act 2013 retrieved

> Test Suite 4: Document 1 Audit (`contract-fraudulent.html`)
  [PASS] High risk score calculated (98/100)
  [PASS] Profession mismatch correctly flagged (Driver vs Cleaner)
  [PASS] Salary deficit correctly calculated (2,500 vs 800 SAR)
  [PASS] Passport confiscation clause detected (Decision 166)
  [PASS] Discretionary wage clause detected (Article 90)
  [PASS] Leave restriction clause detected (Article 109)
  [PASS] Sponsor identified as Al-Bashaer General Trading
  [PASS] Bangla voice summary generated

======================================================
 FINAL RESULTS: 50 PASSED, 0 FAILED
 ACCURACY RATE: 100.0%
======================================================
```
