# ProbashiShield AI - Business Model, Unit Economics & Pitch Strategy

**Track:** Idea to Unicorn (I2U) | **Domain:** CivicSphere & FinSphere AI  
**Version:** 2.0 - Production Validated  
**Transparent Stage Disclosure:** Currently operating in the pre-revenue pilot stage (Realized Revenue: BDT 0). Migrant worker safety audits, 200 live tools (`/tools`), and the 195-country diplomatic directory remain **BDT 0 forever for individual workers**.

---

## 1. Business Model Canvas (Executive Summary)

- **Value Proposition:** Browser-native pre-departure contract fraud detection, 200 live AI/fintech migrant tools, a 195-country diplomatic directory, and post-arrival welfare telemetry powered by Triple-RAG and 6-source OSINT.
- **Customer Segments:**
  1. *Migrant Workers & Families (B2C):* Forever-free (BDT 0) pre-departure contract checks, `/demo`, `/tools`, `/verify`, and post-arrival safety telemetry (`/family`, `/eoc`).
  2. *Commercial Remittance Banks & MFS Partners (B2B2C):* BRAC Bank, Islami Bank Bangladesh, City Bank, bKash, Nagad.
  3. *Ethical Recruiting Agencies & Global Buyers (B2B SaaS):* BMET-licensed agencies and EU CSDDD supply-chain auditors requiring bulk verification and trust certificates (`/verify`, `/agency`, `/app`).
  4. *Government & Embassies (Institutional G2B):* BMET, Ministry of Expatriates' Welfare, and Bangladesh diplomatic missions across 195 countries (`/eoc`).
- **Channels:** Responsive web platform across 26 prerendered routes (Mobile, Tablet, Laptop, Desktop), recruiting agency desks, pre-departure briefing centers, and planned WhatsApp Business Cloud API.
- **Revenue Model:** High-margin hybrid monetization (Bank Bounties + Optional B2C QR Dossier Packs + Agency & ESG Compliance SaaS).
- **Cost Structure:** Near-zero serverless infrastructure overhead (Cloudflare Pages, Workers, R2 free tiers, Firebase Spark) and micro-cent LLM API inference.

---

## 2. Unit Economics & Scalability

Unlike logistics-heavy startups, ProbashiShield operates with software-native gross margins exceeding **98-99%**:

| Expense / Revenue Item | Per Unit Cost / Yield (BDT) | Notes |
|---|---|---|
| **Gemini 2.5 Flash Vision API** | ~Tk 0.04 | ~800 prompt tokens + 400 completion tokens (client OCR reduces VLM token load) |
| **Tesseract.js OCR & Canvas ELA** | Tk 0.00 | Executes client-side in the user's browser |
| **Cloudflare Edge Worker API** | Tk 0.00 | Free tier covers 100,000 requests/day (`probashi-api`) |
| **Cloudflare R2 Object Storage** | Tk 0.00 | Free tier covers 10 GB and 1M write operations/month (`probashi-contracts`) |
| **Firebase Auth & Firestore** | Tk 0.00 | Spark free tier covers 50k reads/day and 20k writes/day |
| **Total Variable Cost Per Audit** | **~Tk 0.05** | **Ultra-low marginal compute cost** |
| **Worker Core Safety Audit** | **Tk 0.00 (Free Forever)** | Core contract audit, 200 tools, 195-country DB remain free to workers |
| **Optional B2C QR Dossier Pack** | **Tk 299.00** | Verified bilingual QR dossier & audio advisory (~98%+ gross margin) |
| **B2B2C Bank Account Bounty** | **Tk 300.00 - Tk 500.00** | Paid by partner banks upon verified remittance account opening |
| **B2B Agency SaaS (Post-90d Pilot)** | **Tk 15,000 - Tk 40,000/mo** | 90-day pilot Tk 0; bulk contract audits, BMET trust badges & CSDDD checks |

### Projected Post-Pilot Year-1 Revenue Scenarios:
- **Scenario A (Conservative):** 50,000 paid dossiers (Tk 299) + 50,000 bank bounties (Tk 350) + 50 agency subscribers (Tk 20k/mo) = **Tk 4.44 Crore**.
- **Scenario B (Base Case):** 150,000 paid dossiers + 150,000 bank bounties + 150 agency subscribers = **Tk 13.33 Crore**.
- **Scenario C (Unicorn Trajectory):** Expansion across South and Southeast Asia (Nepal, India, Sri Lanka, Philippines) reaching 1,000,000+ audited workers annually = **Tk 50+ Crore ($4.5M+ USD)**.

---

## 3. Team Scoring Bonus Breakdown (+7 Points)

```
Team Members: 6 Members (Max Cap 5 pts)         --> +5 Points
Diversity: 1 Female Member (Sanzida Rahman)     --> +1 Point
Global Reach: 1 NRB Member (Rakibul Islam, KSA) --> +1 Point
-------------------------------------------------------------
TOTAL PRE-JUDGMENT SCORING ELIGIBILITY:         --> +7 Points
```

---

## 4. Competitive Differentiation: "Why Not Just ChatGPT?"

| Capability | Generic LLM (ChatGPT / Claude) | ProbashiShield AI (v2.0) |
|---|---|---|
| **Bilingual Arabic/English Contract OCR** | Reads text in isolation | In-browser Tesseract.js + Canvas ELA whiteout tampering heatmap |
| **Broker Promise Reconciliation** | Requires complex manual prompting | Automated Discrepancy Engine calculating exact % wage deficit |
| **Statutory Grounding** | Prone to hallucinations | Triple-RAG indexing Gulf & Bangladesh labor statutes with citations |
| **Sponsor & Agency Intelligence** | Has zero real-time entity records | Graph RAG + 6-source live OSINT (GLEIF, RDAP, DNS, Wikidata, Wikipedia, OSM) |
| **Global Mission & Tool Coverage** | Generic chat output | 200 live tools (`/tools`) + 195-country diplomatic DB (`/eoc`, `/tools`) |
| **Worker Accessibility & Privacy** | English-centric chat UI | Bangla-first (`০-৯`), Light-default, 4-device responsive UI, Bangla voice, PDPA 2026 |

---

## 5. 12-Slide Pitch Deck Structure

1. **Slide 1 - Title & Hook:** ProbashiShield AI - Protecting 1.2 Crore Migrants Before They Board the Plane.
2. **Slide 2 - The Crisis:** $4.5B spent annually, 60% fraud rate, verbal driver promise vs. actual cleaner contract.
3. **Slide 3 - The Blind Spot:** Pre-departure deception + post-arrival telemetry and diplomatic blindness.
4. **Slide 4 - The Solution:** One snap, 3-second audit, Bangla voice advisory, 200 tools, 195-country directory.
5. **Slide 5 - Live Product Demo:** Walkthrough of [probashi-shield.pages.dev](https://probashi-shield.pages.dev) catching 7 planted frauds on Doc 1 across 26 routes.
6. **Slide 6 - Deep AI Architecture:** Client ELA + Tesseract.js, Cloudflare Workers + R2 mesh, 3-tier Vision AI, Triple-RAG engine.
7. **Slide 7 - Benchmark Validation:** 50/50 tests passed (100% accuracy) on real Gulf contract benchmark suite + PDPA 2026 compliance.
8. **Slide 8 - Business Model:** Workers free forever (Tk 0); bank bounties (Tk 300-500), QR dossiers (Tk 299), agency SaaS (90d free pilot, then Tk 15k-40k/mo).
9. **Slide 9 - Unit Economics:** ~Tk 0.05 marginal audit cost vs. Tk 300+ ecosystem revenue (>98-99% gross margin).
10. **Slide 10 - Go-to-Market & Scale:** Bangladesh corridor -> Nepal, India, Philippines corridors across 195 countries.
11. **Slide 11 - The Builders:** Team CLYBo (6 members, +7 pre-judgment bonus points).
12. **Slide 12 - The Ask & Vision:** Institutional data partnerships (BMET/MoFA), bank pilots, and ethical agency onboarding.
