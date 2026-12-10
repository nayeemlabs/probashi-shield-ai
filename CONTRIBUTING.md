# Contributing to ProbashiShield AI (Open-Source Core)

Thank you for helping make cross-border employment and supply-chain verification accessible globally under the **MIT License**.

## How You Can Contribute

### 1. Add a Country Labor Law or ILO Rulepack
Statutory rules live in `web/src/lib/rag.ts` under `GULF_LABOR_LAW_CORPUS`.
Each entry follows the `LaborLawArticle` interface:

- `id`: Unique statute key (e.g. `EU-CSDDD-01`, `MY-EA-1955`)
- `jurisdiction`: Country or international body (`Saudi Arabia`, `UAE`, `Qatar`, `Malaysia`, `Singapore`, `ILO Global`, `Bangladesh`)
- `lawName` & `article`: Official statute citation
- `topic`: `wage | leave | passport | profession | working_hours | recruitment_fee`
- `legalTextEn`, `legalTextBn`, optional `legalTextAr`: Clear verified summaries
- `violationSeverity`: `LOW | MEDIUM | HIGH | CRITICAL`

### 2. Local Development & Verification

```bash
# Install dependencies
npm install
cd web && npm install && cd ..

# Typecheck, lint, and build (includes static prerender in tools/prerender.mjs)
cd web
npx tsc --noEmit
npm run lint
npm run build
cd ..

# Run the 50-check Triple-RAG forensic benchmark
node --experimental-strip-types tools/test-rag-audit.mjs
```

### 3. Ethical AI & Privacy Rules
- Never commit personal emails, private API keys, or mock user credentials.
- Never alter statutory thresholds to suppress real contract violations.
- All automated risk verdicts must cite verifiable legal articles or live OSINT signals (`GLEIF`, `RDAP`, `DNS`, `Wikidata`, `World Bank`) alongside human-in-the-loop guidance.
