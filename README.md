# ProbashiShield AI — প্রবাসীশিল্ড এআই

**The 24/7 Autonomous AI Guardian for 1.2 Crore Migrant Workers.**
Browser-native contract forensics, Triple-RAG legal verification, family welfare telemetry, and embassy crisis-response platform for Bangladeshi migrant workers. **Team CLYBo** — International AI Builders Congress 2026 (CloudCamp BD), CivicSphere & FinSphere AI, Idea to Unicorn track.

Live: https://probashi-shield.pages.dev · API: https://probashi-api.probashishield.workers.dev · Docs: https://probashi-shield.pages.dev/docs · Repo: https://github.com/nayeemlabs/probashi-shield-ai

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier (Cloudflare Pages)"]
        WEB["React 19 Web App<br/>probashi-shield.pages.dev"]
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

> **Planned Roadmap (Phase 2+):** WhatsApp Business Cloud API channel, Whisper + Edge TTS voice pipeline, and offline embassy edge inference (Ollama + Qwen2.5).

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
web/                 React 19 + TS + Vite + Tailwind v4 frontend
workers/api/         Cloudflare Worker (upload, file serve, admin stats, AI mesh)
api/openapi.yaml     OpenAPI 3.1 specification for probashi-api
firestore.rules      RBAC: owner / family / embassy / admin claims
firebase.json        Firestore rules deploy config
deploy.ps1           One-command GitHub sync + Cloudflare Pages/Worker + Firebase deploy
tools/               Asset renderer, deck generator, admin-claim, docs seeder, RAG test suite
assets/              Brand SVG/PNG, OG images, fonts (local only)
docs/                PRD, architecture, business model, pitch deck, submission checklist
```

## Key Routes

`/` landing · `/login` auth · `/audit` contract upload & forensics · `/vault` secure doc vault, expiry & wage ledger · `/laws` 24/7 AI legal guardian, Arabic voice cards & remittance calculator · `/family` family telemetry · `/eoc` embassy SOS dashboard · `/agency` 3-tier agency registry · `/settings` profile · `/admin` super-admin portal · `/admin/docs` docs editor · `/docs` live pitch deck + tech docs

## Security Model

Firebase Auth RS256 JWT verified cryptographically in Worker via Google JWKS (`crypto.subtle.verify`); Firestore rules enforce owner/role claims; R2 objects are private and served only through the Worker with ownership checks; admin access uses `admin` custom claims; secrets live in `.env` (gitignored) and Worker bindings, never in the repo.
