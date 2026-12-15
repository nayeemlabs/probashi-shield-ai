# ProbashiShield AI (v2.0) - Open-Source Global Workforce & Entity Trust OS

**MIT-Licensed Open-Source Forensic Contract Verification, Live 6-Source OSINT Search & Cross-Border Worker Protection Platform.**
Built on Cloudflare Edge + Firebase + Multi-Tier Multimodal AI, expanding from Bangladesh's migration & RMG corridors to **190+ origin/destination countries worldwide**. **Team CLYBo** - MIT Open-Source Core + B2B Supply-Chain Compliance SaaS.

Live: https://probashi-shield.equisaas-bd.com · Mirror: https://probashi-shield.pages.dev · 3-Min Pitch Deck: https://probashi-shield.equisaas-bd.com/pitch · Figma UI (23 Screens): https://www.figma.com/design/orynuKiu2kb6yBMXXZ1T31 · Docs: https://probashi-shield.equisaas-bd.com/docs · Repo: https://github.com/nayeemlabs/probashi-shield-ai

## Open-Source & Five-Pillar Capabilities

- **Live Multi-Source OSINT Search (`/api/osint/search`, `/agency`):** Queries **GLEIF Global LEI Registry** (`2.5M+` corporate entities), **RDAP Domain Age & Cloudflare DoH MX/SPF/DMARC**, **Wikidata**, **Wikipedia**, **OpenStreetMap Nominatim**, **World Bank Macro Indicators**, and live FX parity (`open.er-api.com`) with Cloudflare KV edge caching.
- **Multimodal Forensic Contract Studio (`/audit`):** Client-side Canvas Pixel Error-Level Analysis (ELA), Arabic/English Tesseract OCR, ICAO Passport MRZ decoding, Domain Spoof verification, **ILO + GCC + EU Labor Statutory RAG (`50/50` accuracy)**, and side-by-side clause redlining.
- **Open-Source Developer Hub (`/opensource`):** MIT License, downloadable JSON country statute rulepacks (`KSA`, `UAE`, `Qatar`, `Malaysia`, `Singapore`, `Bangladesh`, `ILO Global`), live interactive OSINT & RAG API playground, and self-hosting blueprint.
- **B2B Supply-Chain & Agency Governance (`/app`, `/cases`, `/eoc`):** Multi-tenant RBAC workspaces, bulk compliance screening, SHA-256 chain-of-custody evidence vault, and GPS-linked Embassy EOC triage.

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier (Cloudflare Pages)"]
        WEB["React 19 Web App<br/>probashi-shield.equisaas-bd.com"]
        ELA["HTML5 Canvas ELA Forensics<br/>+ Tesseract.js (ara/eng OCR)"]
        RAG["Triple-RAG Engine<br/>Law Corpus · Agency Graph · Discrepancy"]
        TTS["Web Speech API<br/>Bangla Voice Summary (bn-BD)"]
    end
    subgraph Edge["Cloudflare Edge (Free Tier)"]
        WORKER["Worker: probashi-api<br/>JWKS RS256 Verify · R2 · AI Mesh"]
        R2[("R2: probashi-contracts<br/>Private Contract Images")]
    end
    subgraph Firebase["Firebase (Auth & DB)"]
        AUTH["Authentication<br/>Email + Google"]
        FS[("Firestore<br/>users, audits, workers,<br/>sosIncidents, docs*")]
        ADM["Admin SDK<br/>Custom Claims & RBAC"]
    end
    subgraph AI["Multi-Tier Vision AI Mesh"]
        GEM["Tier 1: Gemini 2.5 Flash<br/>Arabic/EN Contract Vision"]
        GROQ["Tier 2: Groq Llama-4 Scout 17B<br/>Fast Vision Fallback"]
        LLAVA["Tier 3: Workers AI LLaVA 1.5<br/>Zero-Egress Edge Fallback"]
    end
    WEB --> ELA
    WEB --> RAG
    WEB --> TTS
    WEB --> AUTH
    WEB --> WORKER
    WORKER --> R2
    WORKER --> AI
    AUTH --> FS
    ADM --> FS
```

> **Live & Roadmap:** 5 Streamable HTTP MCP servers (18 tools), Whisper Large v3 Turbo STT, BAAI BGE-M3 semantic law search, daily Cloudflare Cron (`0 6 * * *`), and WhatsApp/Telegram webhook beta are live. Planned Phase 2+: official BMET/MoFA API MoUs, commercial bank escrow, and offline embassy LAN nodes (Ollama + Qwen2.5-14B).

## Use Case Diagram

```mermaid
flowchart LR
    W((Migrant Worker)) -->|contract photo| AUD[Contract Audit]
    W -->|monthly check-in| WEL[Welfare Telemetry]
    W -->|emergency SOS| SOS[SOS Rescue]
    F((Family in BD)) -->|status view| WEL
    E((Embassy EOC)) -->|rescue dossier| SOS
    A((Agency)) -->|tier & compliance| AUD
    AUD --> RPT[Bangla Audit Report + Voice]
    WEL --> ALERT[Anomaly Alerts]
    SOS --> DOS[Rescue Dossier]
```

## Data Flow

```mermaid
sequenceDiagram
    participant U as Worker (Web App)
    participant C as Client (ELA + OCR + Triple-RAG)
    participant W as probashi-api Worker
    participant R2 as Cloudflare R2
    participant AI as Vision AI Mesh
    participant F as Firestore
    U->>C: Upload contract photo + broker promise
    C->>C: Run ELA tampering check + Tesseract OCR
    U->>W: POST /api/upload (Firebase ID token)
    W->>W: Verify RS256 JWT (Google JWKS)
    W->>R2: Put contracts/{uid}/{ts}-{file}
    W-->>U: Object key
    U->>W: POST /api/analyze (key + OCR + promise)
    W->>R2: Fetch image
    W->>AI: Gemini 2.5 Flash -> Groq -> Workers AI LLaVA
    AI-->>W: Structured Arabic/EN extraction
    W-->>U: Extracted contract fields
    C->>C: Triple-RAG statutory + agency verification
    U->>F: Save audit report + Bangla summary
    F-->>U: Risk score + Bangla voice playback
```

## Deployment Map

| Layer | Service | Cost |
|---|---|---|
| Hosting | Cloudflare Pages `probashi-shield` | Free |
| API / Storage | Worker `probashi-api` + R2 `probashi-contracts` | Free (10 GB) |
| Auth / DB | Firebase Spark (Auth, Firestore) | Free |
| AI | Gemini 2.5 Flash / Groq Llama-4 / Workers AI LLaVA | Free tier |
| Repo | github.com/nayeemlabs/probashi-shield-ai | Public |

## Repo Layout

```
web/                 React 19 + TS + Vite 8 + Tailwind v4 frontend (28 prerendered routes)
workers/api/         Cloudflare Worker (AI mesh, 5 MCP servers, 6-source OSINT, R2, Cron)
functions/           Cloudflare Pages edge proxy routes (/api/* and /mcp/*)
api/openapi.yaml     OpenAPI 3.1 v2.0.0 specification for probashi-api
data/                195-country global diplomatic & corridor dataset
demo-docs/           6 synthetic Gulf ground-truth benchmark documents + GROUND_TRUTH.md
n8n/                 Phase-2 self-hosted escalation workflow blueprints
firestore.rules      RBAC: owner / family / embassy / admin claims
firebase.json        Firestore rules deploy config
deploy.sh / .ps1     One-command build, prerender, GitHub sync, Cloudflare & Firebase deploy
tools/               Prerenderer, v2.0 PPTX deck generator, 50/50 RAG eval, 30/30 smoke tests
docs/                PRD, architecture, UI/UX plan, business model, v2.0 PPTX pitch deck
```

## Key Routes

`/` landing & instant search · `/pitch` 3-minute bilingual competition pitch deck · `/demo` 60-second zero-login forensic audit demo · `/audit` forensic contract studio & domain check · `/agency` live 6-source OSINT + BMET 3-tier verification · `/laws` ILO & global labor law + live FX calculator · `/tools` 200 live protection tools & 195-country mission hub · `/verify` 1-second public QR/Escrow/RL verifier · `/jobs` zero-fee Employer-Pays direct jobs · `/opensource` MIT open-source API hub, 5 MCP servers & security self-test · `/vault` encrypted doc vault & wage ledger · `/cases` SHA-256 case locker · `/app` multi-tenant B2B compliance workspace · `/family` family check-ins · `/eoc` emergency EOC · `/privacy` Bangladesh PDPA 2026 policy · `/terms` terms of service · `/docs` live documentation & architecture

## Security Model

Firebase Auth RS256 JWT verified cryptographically in Worker via Google JWKS (`crypto.subtle.verify`); Firestore rules enforce owner/role claims; R2 objects are private and served only through the Worker with ownership checks; admin access uses `admin` custom claims; secrets live in `.env` (gitignored) and Worker bindings, never in the repo.
