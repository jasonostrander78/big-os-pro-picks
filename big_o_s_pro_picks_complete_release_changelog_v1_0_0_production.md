# Big O's Pro Picks — Changelog

All notable releases, deep code audits, and verified rollback targets for **Big O's Pro Picks**.

---

### [1.0.0 PRODUCTION] — 2026-12-07 (FIRST OFFICIAL PRODUCTION RELEASE)
- **Production Lock & Migration:** Promoted **`big_os_pro_picks.html`** and all three **Cloudflare CORS Relay Workers** to **`v1.0.0 PRODUCTION`** with automatic `localStorage` migration from `v7.9.23 STABLE` (and earlier builds).
- **AI + API Consensus Projections Everywhere:** Added **AI Projected Score**, **AI Fair Line**, **AI Fair Total**, and **AI Projected Player Prop Stat** across **Lock of the Day**, **Matchups**, **🔥 Sharp & Fast Lines**, **OVER Props**, **HTML Report Previews**, and **Multi-Page `.PDF` Exports**.
- **Performance Backtest & AI Post-Mortems:** Renamed tab to **📈 Performance Backtest**, removed the 3-game-per-sport cap so **every** completed decision (3-Day CST + Today's Finals) is graded, and added detailed **🧠 AI Win/Loss Post-Mortem** summaries across the UI, HTML previews, and per-sport `.PDF` exports.
- **Embedded CST TV Schedules & Accurate Tip Times:** Removed the redundant standalone TV tab, embedded `📺 TV / Stream · 🕒 CST` badges directly inside every event card and export, switched baseline games to realistic CST tip-off slots, and added ESPN `TBD` / midnight-ET placeholder detection.
- **Synced Event Status Filters:** Added **`All`**, **`🔴 Live`**, **`🕒 Upcoming`**, **`⚡ Live + Upcoming`**, and **`🏁 Completed`** filters synced across the header dropdown, header quick-filter bar, and inline Matchups toolbar.
- **Hardened Feeds & Clean Deployables:** Hardened BettingPros v3 numeric coercion and stripped stray outer code fences across all deployable files.
- **Rollback Target:** `v7.9.23 STABLE`

---

### [7.9.23] — 2026-12-07 (COMPLETE CODING AUDIT & LOCKED STABLE BUILD)
- **Critical `fetchWithTimeout()` Fix (AUD-23-1):** Restored the missing `AbortController`-backed `fetchWithTimeout()` helper required by ESPN sync, Paid APIs sync, 3-Day Backtest grading, Telegram messaging/PDFs, and Relay Worker testing.
- **Clean Deployables (AUD-23-2):** Stripped stray outer markdown code fences from `big_os_pro_picks.html` and all three Cloudflare CORS Relay Worker `.js` files.
- **SharpAPI Selection Matching & Paid Feed Hardening (AUD-23-3 & AUD-23-4):** Updated `normalizeTeamKey()` to strip spread numbers (e.g., `"Timberwolves -2.5"`), safely coerced ESPN numeric/string spreads & totals, and upgraded BettingPros v3 sync to follow the active sport filter and accept `json.props || json.data`.
- **Cloudflare Worker Parity (AUD-23-5):** Upgraded all 3 relay workers to `v7.9.23 STABLE` with `/health` checks, duplicate-path normalization, `X-API-Key` support, and proper `HTTP 400` invalid-route responses.
- **Rollback Target:** `v7.9.22 STABLE`

---

### [7.9.22] — 2026-12-07 (SHARPAPI V1 HTTP 404 FIX & RELAY PATH NORMALIZATION)
- **SharpAPI v1 404 Fix (Client + Workers):** Updated `cleanRelayBase()` to strip pasted `/api/v1`, `/v1`, or `/v3` suffixes and added path normalization inside `cloudflare_sharp_cors_relay_worker.js` and `cloudflare_cors_relay_worker.js`.
- **Official SharpAPI v1 Query & Fallback:** Switched to `/api/v1/odds/best?league=nba,ncaab,nfl,ncaaf&market=spread,total&is_main_line=true&limit=100` with automatic fallback to `/api/v1/odds` on 404.
- **Rollback Target:** `v7.9.21 STABLE`

---

### [7.9.21] — 2026-12-06 (LIVE, UPCOMING & COMPLETED EVENT STATUS FILTER)
- **Event Status Badges & Active Default:** Added **`🕒 UPCOMING`**, **`🔴 LIVE`** (live score/clock), and **`🏁 FINAL`** badges plus an Active-by-default header status filter (`Active`, `Upcoming`, `Live`, `Completed`, `All`) that excludes completed games from Lock of the Day, Bet Slip, and default exports.
- **Rollback Target:** `v7.9.20 STABLE`

---

### [7.9.20] — 2026-12-06 (DEEP CODE AUDIT & LOCKED STABLE BUILD)
- **Multi-Sport Odds Sync & PDF Hardening:** Upgraded The Odds API v4 to 1-call `/v4/sports/upcoming/odds/`, added PDF word-wrapping (`wrapPdfLines`), preserved `openSpread` on ESPN re-syncs, preserved off-day sports in 3-day backtest syncs, and delayed blob URL revocation by `1500ms`.
- **Rollback Target:** `v7.9.19`