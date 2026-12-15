# Mock / Judge Credentials - ProbashiShield AI (v2.0)
# Fill secret fields at submission time. Everything else is live and working.

# === PUBLIC (no login needed) ===
SITE_URL=https://probashi-shield.pages.dev
DEMO_URL=https://probashi-shield.pages.dev/demo
TOOLS_URL=https://probashi-shield.pages.dev/tools
VERIFY_URL=https://probashi-shield.pages.dev/verify
DOCS_URL=https://probashi-shield.pages.dev/docs
PRIVACY_URL=https://probashi-shield.pages.dev/privacy
API_URL=https://probashi-api.probashishield.workers.dev
OPENAPI_URL=https://probashi-shield.pages.dev/openapi.yaml
REPO_URL=https://github.com/nayeemlabs/probashi-shield-ai
ADMIN_DOCS_URL=https://probashi-shield.pages.dev/admin/docs

# === JUDGE LOGIN (pick one) ===
# Option A - Google login (recommended, no password needed):
JUDGE_GOOGLE_EMAIL=<fill: any gmail - creates account on first login>
# Option B - Email/password demo account (create at submission or use):
JUDGE_EMAIL=<fill>
JUDGE_PASSWORD=<fill>

# === SUPER ADMIN (team use) ===
ADMIN_EMAIL=jannatulnayeemdev@gmail.com
ADMIN_PASSWORD=<fill if email login used>
ADMIN_CLAIM=admin:true (Firebase custom claim, already set)

# === WHAT JUDGES CAN SEE (26 Routes, Bangla + Light defaults via ps_lang_v2 / ps_theme_v2) ===
# /                landing (Bangla default, EN toggle, Light/Dark toggle, 4-device responsive)
# /demo            60-second zero-login interactive Triple-RAG judge demo
# /tools           200 live AI/fintech tools + 195-country diplomatic mission directory
# /verify          1-second zero-login QR, Escrow (ESC-*), CSDDD, and RL license verifier
# /agency          BMET 3-tier registry + 6-source live public OSINT lookup
# /laws            Gulf labor statutes, Arabic emergency voice cards & 2.5% remittance guide
# /jobs            ILO C181 direct-hire zero-fee portal
# /docs            live documentation, architecture & pitch deck
# /privacy         Bangladesh PDPA 2026 (Act No. 63 of 2026) 8-section policy
# /login           email/password + Google sign-in (/auth redirects to /login)
# /audit           contract image upload -> R2 + ELA + OCR + Triple-RAG (requires login)
# /family /eoc     family check-in telemetry & 195-country embassy SOS center (require login)
# /vault /cases    private R2 document vault & case evidence manager (require login)
# /admin           super admin only (R2 stats, platform counts, telemetry)
# /admin/docs      docs visibility/schedule/section/team editor (admin only)
# /settings        profile photo upload (square crop + 256px JPEG -> R2) & PDPA data erasure

# === PROFILE PHOTO PIPELINE ===
# Google login -> photoURL auto-synced to Firestore users/{uid}
# Email login -> /settings upload -> canvas square-crop -> 256px JPEG q0.85 -> R2 -> Firestore
# Avatar shown in top nav + /settings

# === FREE-TIER GUARANTEE ===
# Cloudflare Pages/Workers/R2: free tier only, zero egress fees
# Firebase Spark: Auth + Firestore free quotas
# No paid services, no card charges
