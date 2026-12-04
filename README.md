# MaintainIQ: AI-powered QR maintenance and asset history

Track A (advanced full-stack + GenAI) submission. MERN stack with an immersive React Three Fiber / GSAP frontend.

**Core flow:** register asset → QR + public page → report issue (AI triage, human review) → assign → inspect → maintain (parts, cost, evidence) → resolve → permanent history → AI service report.

## Stack
- **Client:** React 18 + Vite, Tailwind, React Router, Axios, Three.js / React Three Fiber / drei (hero QR scene), GSAP ScrollTrigger (one pinned, scrubbed master timeline), Framer Motion (page, splash, hero and auth transitions + progress bar), react-type-animation, SweetAlert2, React Hot Toast, Lucide. Light/dark theme persisted in localStorage (the landing page is always dark). Splash plays on every refresh. `prefers-reduced-motion` gives a plain stacked landing page with no pinning or 3D.
- **Server:** Node, Express, MongoDB/Mongoose, bcryptjs, JWT in HTTP-only cookies, Zod validation, Helmet, CORS, express-rate-limit, Multer 2 (memory storage, files saved in MongoDB), `qrcode`.
- **AI:** server-side only (`ANTHROPIC_API_KEY`). Structured JSON validated with Zod; 12 s timeout; automatic rule-based fallback; safety post-filter forces "stop using / call a qualified technician" for hazards.

## Landing page: the scroll tells the product story
One pinned, scrubbed GSAP timeline. Each chapter is a mock of a real MaintainIQ screen performing one step of a real request, and you dive through it into the next: **Scan and report** (phone scans the QR, public asset page opens) → **AI triage** (complaint typed, AI drafts, reporter edits) → **Admin assigns** (issue lands, technician picked, counters change) → **Technician fixes** (inspection, part, resolved, asset Operational) → **Asset history** (timeline + AI service report) → **How it works** → **About / CTA**. Chapter start/stop times in `Landing.jsx` (`E`, `CHAPTERS`) drive the nav highlight, side dots and jump links. Scroll length is the `end:` value of the ScrollTrigger.

## Run locally
```bash
# 1. API
cd server && npm install   # edit server/.env first (JWT_SECRET, MONGO_URI, ...)
npm run seed        # demo data + users
npm run dev         # http://localhost:5000

# 2. Client (new terminal)
cd client && npm install && npm run dev   # http://localhost:5173
```
Needs Node 24+ (Node 26 LTS recommended) and MongoDB (local, or Atlas via `MONGO_URI`). Without `ANTHROPIC_API_KEY` the triage uses the fallback classifier. Uploads are handled in memory (nothing is written to disk). Evidence files are stored in MongoDB and served from `/api/media/:id`; set `PUBLIC_API_URL` to your API's public URL in production.

### Demo credentials (after `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@maintainiq.dev | Admin123! |
| Technician | tech@maintainiq.dev | Tech123! |
| Technician | tech2@maintainiq.dev | Tech123! |

The seed prints the public URL of "Classroom Projector 01" (`/a/<publicId>`), so you can run the full demo scenario.

## Demo script (matches the brief)
1. Admin → Assets → Register "Classroom Projector 01" → QR appears (download, copy link, print label).
2. Open the public link (or scan the QR) → Report an issue → type the HDMI complaint → **Suggest details with AI** → edit → send.
3. Admin → Issues → assign a technician.
4. Technician → start inspection → record findings, replaced HDMI cable and cost → Mark resolved.
5. Asset returns to **Operational**; History shows every step. Generate the AI service report on the issue.

## Business rules implemented (server-enforced)
Unique asset codes (409) · immutable `publicId` so renames never break QR · retired assets readable but flagged and closed to new reports · state machine for issues · technicians only see/update their own issues · no resolve without a maintenance note · cost ≥ 0 · next service ≥ completion date · closed issues locked until reopened · append-only history (schema blocks update/delete) · public page exposes no serials, notes, costs, technician or user details · critical issues get an edge bar, icon and label (not colour alone).

## Bonus items included
GitHub Actions (tests, build), rate limiting (auth, public report, AI), bulk QR label sheet, AI maintenance summary + preventive recommendation, recurring-failure detection (dashboard and AI warning), AI field provenance (`aiSuggested` / `edited`). Not included: AWS deploy, Redis, email. Add them only where justified.

## Structure
```
server/src  config · models · middleware · controllers · routes · services (ai, storage, history) · utils/workflow.js
server/docs api.md            server/test workflow tests
client/src  pages · components · context · lib
```
See `server/docs/api.md` for the API reference. Deploy tip for split domains: set `COOKIE_SAMESITE=none`, `CLIENT_URL` to the client origin and `VITE_API_URL` to the API URL.

## AI declaration
Built with AI assistance (Claude). Review the code and be ready to explain every module in the live evaluation.
