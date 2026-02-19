# Prehravac — Project Documentation

## What It Is

A personal audiobook player PWA that **aggregates** multiple Czech audiobook services (Audioteka, Audiolibrix) into a single library. Instead of downloading files, it streams directly from service CDNs — no storage costs, no DRM management. Built for a family of 3 users + guest access.

**In one sentence:** "Czech audiobook Spotify" — one app, multiple services, offline-capable, zero downloads.

---

## What Makes It Non-Standard

### 1. No API — Reverse-Engineered Everything

Audioteka has no public API. The entire data pipeline is reverse-engineered:
- **Puppeteer sync** (`tools/sync.js`) opens a real browser, logs in, scrapes the library via intercepted API calls
- **Algolia credentials** are captured by intercepting network requests during website searches
- **Auth tokens** are extracted from session cookies and refreshed via undocumented `RefreshToken` command
- **CDN URLs** are signed CloudFront URLs valid ~3 hours, resolved on-demand via a Vercel proxy

This is fragile by nature — any Audioteka website change can break the sync.

### 2. No Framework — 4,145 Lines of Vanilla JS

The entire app is a single `app.js` file (4,145 lines) with no build step, no bundler, no framework. This is intentional:
- Loads instantly as a PWA
- No dependency management or upgrade headaches
- Direct control over every DOM operation
- Service worker caches the exact files that exist

The tradeoff: `app.js` is a monolith. Navigation, rendering, state, data loading, caching, tagging — all in one file. It works because the app has exactly 3 views and one developer.

### 3. Seek Bar — Fixed-Window Relative Navigation

The most opinionated UX decision. Standard audiobook players use chapter-based seek bars where 1cm of drag = wildly different time depending on chapter length (2 seconds in a short chapter, 20 minutes in a long one).

Prehravac uses a **30-minute window with dot intervals**:
- Always shows ±15 minutes from current position
- Dots at 5-minute intervals
- 1cm of drag always = same time delta
- Muscle-memory friendly — you learn "3 dots right = 15 minutes"

### 4. AI-Assisted Metadata Pipeline

Audioteka descriptions are marketing noise. A 4-layer pipeline cleans them:
1. **Regex** strips headers, bios, credits, ALL CAPS taglines
2. **Manual overrides** (~100 series, ~100 genre tags) hand-curated
3. **Gemini 2.0 Flash** classifies genre/sub-genre and detects series membership
4. **Gap repair** algorithm auto-assigns untagged books to incomplete series

Manual always wins over AI. The taxonomy evolved through 4 major revisions before landing on "general → specific" (genre = broad shelf, sub = what makes THIS book distinctive).

**Why 4 layers for series detection:** No single method catches everything. Regex catches ~152 books (7.5%) — only works when Audioteka's description contains `SeriesName #N` format. SERIES_OVERRIDES catches ~115 more — needed because Czech book titles don't follow the English "Series: Book" pattern, and Audioteka sometimes adds `#N` tags to their website months after initial sync (stale data problem). AI (Gemini) catches series that humans haven't manually mapped yet — but it's non-deterministic and costs money, so it's the fallback, not the primary. Gap repair catches the last few — if a series has parts 1 and 3, the untagged book by the same author is probably part 2. The priority order (regex → overrides → AI → gap repair) is deliberate: deterministic methods first, expensive/fuzzy methods last.

**Known issue — stale descriptions:** Book descriptions are fetched once during sync and never updated. Audioteka sometimes adds series tags (`#N`) to their website descriptions months after initial publication, so the regex layer misses series that would otherwise be detected. Mitigation: SERIES_OVERRIDES for known cases, AI detection as fallback.

### 5. Offline Without Downloads

Users never explicitly "download" books. The system auto-caches:
- **During playback**: prefetches all remaining chapters (2.5s apart)
- **On discovery**: precaches chapter 0 of new books (100MB budget)
- **LRU eviction**: drops oldest books when IndexedDB hits ~500MB
- **5-tier URL resolution**: IndexedDB blob → in-memory → pre-resolved URL → API proxy → null

The user just presses play. If they're offline later, it works.

### 6. Never Store Partial Data

Library books come from `data/library.json` (static file, 10MB deployed on Vercel). The PWA can't modify this file, so any enrichment (genre tags, series detection, AI descriptions) must persist in localStorage:

- **`prehravac-ai-tags`** — the only persistence layer for AI-detected data on library.json books. Without it, every reload would re-trigger Gemini API calls for ~2000 books.
- **One-time cache migrations** (e.g., `prehravac-ai-cache-v3`) — when the cache schema changes, we bump the version flag and clear the cache. The flag prevents clearing on every subsequent load.
- **Why not IndexedDB for metadata?** — localStorage is simpler and the data is small (JSON object with ~2000 keys, each having 4-5 fields). IndexedDB is used for audio blobs (large binary data), not structured metadata.

**The partial cache bug** (historical): AI returned `{genre, sub, series_name, series_part}` but only `{genre, sub}` was cached. Series data was lost on reload. Fixed by storing ALL AI fields. This became a project rule: when caching AI results, store ALL returned fields. The cache is the only persistence layer for library.json books — anything not cached is lost on reload. `retagMissingBooks()` only re-processes books with `!b.tags`, so once a book is cached, it will never be re-tagged.

---

## Architecture At a Glance

```
┌─────────────────────────────────────────────────┐
│                   iPhone (PWA)                   │
│                                                  │
│  index.html ─── app.js (4145 lines, ES module)  │
│       │            │                             │
│  player.js    audio-cache.js (IndexedDB)         │
│       │            │                             │
│  firebase-auth.js  cloud-sync.js (RTDB)          │
│       │                                          │
│  sw.js (service worker, network-first)           │
└──────────────────────┬──────────────────────────┘
                       │
            ┌──────────┴──────────┐
            │   Vercel (Hobby)    │
            │                     │
            │  12 serverless fns  │
            │  ├─ audioteka/* (10)│ ← proxy to api-audioteka.audioteka.com
            │  ├─ audiolibrix (1) │ ← proxy to Audiolibrix R2
            │  └─ cron (1)       │ ← monthly token refresh
            │                     │
            │  Static: library.json (9MB, 2034 books)
            └──────────┬──────────┘
                       │
       ┌───────────────┼───────────────┐
       │               │               │
  Audioteka CDN   Firebase RTDB   Gemini Flash
  (audio streams)  (user data)    (AI tagging)
```

---

## Key Principles

### 1. Stream, Don't Download
Audio plays from Audioteka/Audiolibrix CDNs via signed URLs. IndexedDB caching is transparent to the user — they never see download progress or manage storage.

### 2. Errors Are the System's Problem
No error toasts except as absolute last resort. The app retries with exponential backoff (3s/6s/12s, 3 attempts), auto-resumes on reconnect, re-resolves expired URLs, and evicts cache when quota is full. The user should never have to troubleshoot.

### 3. Czech Language, Mobile-First
All UI text is Czech. Primary device is iPhone. Design uses iOS safe areas, touch-friendly targets (44px+), and the Pajamas-inspired light theme. No dark mode.

### 4. Manual Overrides Win Over AI
AI (Gemini) tags books and detects series, but ~200 hand-curated overrides in `BOOK_TAGS`, `SERIES_OVERRIDES`, and `SERIES_DESCRIPTIONS` always take priority. The AI fills gaps; humans correct mistakes.

### 5. Per-User Data Isolation
Every user (Firebase UID) has isolated favorites and positions — both in localStorage (`prehravac-favorites-{uid}`) and Firebase RTDB (`/users/{uid}/`). Guest reads curated favorites from `/users/default/guest_favorites`. Admin's favorites auto-push to guest favorites.

### 6. Invitation-Only, No Login Gate
No open registration. Allowed emails stored in Firebase RTDB. Email-whitelist login with shared password (no magic links). Everyone starts as guest with full library access; login only matters for cloud sync. Guest mode gives 30 minutes per book with a soft inline banner (not a blocking modal).

**Why this auth approach:** This is a private app for 3-5 family members. The design follows lazy registration — first impression is the product, not a form. Magic links were removed because email-checking-clicking-redirecting is worse UX than just typing an email for 3 users. Firebase Auth requires passwords for `signInWithEmailAndPassword`, so we use a hardcoded shared password (`'prehravac'`) and auto-create accounts — the security boundary is the email whitelist, not the password. The old profile picker (hardcoded avatar buttons) was removed because adding a user meant editing HTML; email input scales to any whitelist size.

### 7. Small Commits, Deploy After Each
Git workflow: one fix or feature per commit, push after each logical group, deploy to Vercel immediately. Service worker version bumps on every meaningful change.

---

## The Three Views + Login Modal

| View | Purpose | Key Interactions |
|------|---------|-----------------|
| **Library** (default) | Cover grid of 2034 books, series grouping — no login gate, everyone starts here | Filter tabs (Oblibene/Novinky/Vsechny), genre tags, author/narrator chips, search |
| **Detail** | Full book info, description, chapters | Play button, favorite toggle, series navigation, metadata links |
| **Player** | Full-screen playback | Seek dots (30-min window), ±30s skip, sleep timer, speed control, chapter list |
| **Login modal** | Email-whitelist auth overlay | "Přihlásit se" link in header → modal with email input. Not a separate view — library stays visible underneath |

Navigation is stack-based (not URL-based). `goBack()` pops the stack and restores scroll position.

**Why no login page:** Login is a rare action (once per device, ever). A full page with URL routing is overkill. The modal overlay keeps the library visible underneath, reinforcing that the app works without login. First impression is the product, not a form.

---

## Data Pipeline

### How Books Get Into the Library

```
1. Run `node tools/sync.js`
2. Puppeteer opens browser → log in to audioteka.com
3. Fetch shelf (purchased) + favourites + Klub catalog (6400+ subscription books)
4. Filter: keep only books by authors already in shelf/favourites (+ manual overrides)
5. Fetch details + tracks for NEW books only (incremental)
6. Get 91-day auth token → save to library.json + Firebase
7. Write library.json (9MB) → auto-deploy to Vercel
8. App loads → AI tags untagged books via Gemini
```

**Key constraint**: Library.json is 9MB and gitignored. It's deployed directly to Vercel as a static JSON file. The app fetches it on load and caches it in localStorage.

### How Audio Plays

```
User taps Play
  → getChapterAudioUrl(chapter)
    → Check IndexedDB cache (offline blob)
    → Check in-memory cache (URL still valid?)
    → Check pre-resolved cdnUrl from library.json
    → Call /api/audioteka/file (Vercel proxy → Audioteka API → signed CDN URL)
    → Return URL or null (with 15s timeout)
  → audio.src = URL
  → Start auto-prefetch of remaining chapters in background
```

### Token Chain

| Token | Source | Lifetime | Purpose |
|-------|--------|----------|---------|
| Firebase ID token | Email-whitelist sign-in | 60 min (auto-refresh at 50 min) | Cloud sync (favorites, positions) |
| Audioteka session | Puppeteer login | ~1 hour | Sync script only |
| Audioteka long-lived | `RefreshToken` command | 91 days | On-demand audio URL resolution |
| Shared Firebase token | `/config/auth.json` | 91 days (cron-refreshed monthly) | All users' audio playback |

---

## File Map

```
prehravac/
├── index.html                  # SPA shell — 3 views + login modal, all in one page
├── manifest.json               # PWA: "Přehrávač audioknih", standalone, portrait
├── sw.js                       # Service worker v132+, network-first, 5s timeout
├── css/styles.css              # 2600 lines — design tokens, all components
├── js/
│   ├── app.js                  # THE monolith (4145 lines) — routing, views, state, tagging
│   ├── player.js               # AudioPlayer class — chapters, seeking, Media Session, sleep
│   ├── api.js                  # Audioteka API client with auto-token-refresh
│   ├── audio-cache.js          # IndexedDB offline cache — store/evict/prefetch blobs
│   ├── cloud-sync.js           # Firebase RTDB — push/pull favorites + positions
│   ├── firebase-auth.js        # Email-whitelist auth, token refresh, shared password
│   ├── profiles.js             # User profiles (guest + authenticated)
│   └── data.js                 # Demo/fallback data
├── api/                        # Vercel serverless functions (12 total)
│   ├── audioteka/
│   │   ├── _shared.js          # Proxy core: CORS, dual-mode auth, request forwarding
│   │   ├── file.js             # Resolve fileHref → signed CDN URL
│   │   ├── book.js             # Fetch book metadata
│   │   ├── tracks.js           # Fetch chapter list
│   │   ├── shelf.js            # List user's purchased books
│   │   ├── login.js            # Email + password → bearer token
│   │   ├── refresh.js          # Token refresh
│   │   ├── progress.js         # Playback position sync
│   │   ├── command.js          # Execute API commands (StartPlayback)
│   │   ├── retag.js            # AI genre tagging via Gemini 2.0 Flash
│   │   └── check-new.js        # New book discovery (weekly cron + client)
│   ├── audiolibrix/stream.js   # Resolve Audiolibrix chapter → R2 CDN URL
│   └── cron/refresh-token.js   # Monthly: refresh 91-day Audioteka token
├── data/
│   ├── library.json            # 9MB, 2034 books (gitignored, deployed to Vercel)
│   ├── dana-library.json       # 272KB, 9 books (Dana's purchased)
│   └── audiolibrix.json        # 193KB, 45 books
├── tools/
│   ├── sync.js                 # Puppeteer sync script (800+ lines)
│   └── .session-cookies.json   # Saved Audioteka session (gitignored)
├── CLAUDE.md                   # Project rules for AI assistants
├── ARCHITECTURE.md             # This file — comprehensive project documentation
├── ROADMAP.md                  # v0.1–v1.14 history
└── ROADMAP-v2.md               # v2.0+ roadmap
```

---

## How to Approach This Codebase

### Reading Order
1. **CLAUDE.md** — project rules, architecture overview, sync process
2. **index.html** — understand the 3 views + login modal and their HTML structure
3. **js/player.js** — self-contained audio engine, clean event-driven API
4. **js/app.js** — the monolith; read section comments (lines 1-50 for globals, 272-337 for router)
5. **css/styles.css** — design tokens at top (lines 1-85), then component sections
6. **tools/sync.js** — the data pipeline
7. **api/audioteka/_shared.js** — how the proxy works

### Key Patterns to Know

**Event-driven player**: `player.js` emits events (`onTimeUpdate`, `onStateChange`, `onChapterChange`). `app.js` subscribes to update UI. Never poll the player.

**Navigation stack**: Views don't have URLs. `navigateTo('library')` pushes to a stack. `goBack()` pops and restores scroll. Max depth 10.

**Favorites as a Set**: `favorites` is a `Set<bookId>`. Toggling adds/removes from Set, persists to localStorage, then debounces (1.5s) to Firebase RTDB.

**Book lookup**: `bookIndex` is a `Map<id, book>` for O(1) lookups. Never use `books.find()`.

**Profile-scoped storage**: Every localStorage key includes `{uid}` suffix. Switching profiles = switching data.

**Rendering**: No virtual DOM. Direct `innerHTML` assignment for views. Event delegation on containers (one handler for all book cards, not one per card). Lazy rendering with IntersectionObserver for large lists.

### What NOT to Do

- **Don't add frameworks** — the vanilla constraint is intentional and non-negotiable
- **Don't add npm dependencies for the frontend** — only Puppeteer (sync tool) and Vercel CLI are allowed
- **Don't use `alert()`, `confirm()`, `prompt()`** — banned by the UX skill; use toasts or inline UI
- **Don't show error toasts for recoverable errors** — retry silently, toast only as absolute last resort
- **Don't break the 12-function Vercel Hobby limit** — currently at 12/12
- **Don't run `--full` sync casually** — it re-fetches all 2034 books and can lose data
- **Don't add dark mode** — light theme only, by design
- **Don't add URL-based routing** — the stack-based navigation is intentional
- **Don't store partial AI data to caches** — when AI returns `{genre, sub, series_name, series_part}`, persist ALL fields. Partial caching creates silent data loss bugs on reload (see §6 above)

---

## Project Timeline (7 weeks)

| Week | Versions | Milestone |
|------|----------|-----------|
| 1 (Feb 10-13) | v0.1–v1.4 | Prototype → 1972 books, series grouping, genre tagging, favorites |
| 2 (Feb 13-14) | v1.5–v1.9 | IndexedDB offline, Firebase sync, seek bar redesign, new-books |
| 3 (Feb 14-15) | v1.10–v2.0 | Audiolibrix, profiles, performance overhaul, error resilience |
| 4 (Feb 15-16) | v2.1–v2.5 | Guest UX, sleep rewind, cron automation, series fixes |
| 5 (Feb 16-17) | v2.6–v2.8 | Seek dots, navigation stack, visual consistency |
| 6 (Feb 17-18) | v2.9 | Lazy registration, email-whitelist auth (replaced magic links) |
| 7 (Feb 18-19) | current | Seek bar fixes, author overrides, Pastorčáková catalog |

---

## Numbers

- **2,034 books** in library (127 purchased, 1,802 Klub, 104 favourited, 1 katalog)
- **9 MB** library.json
- **4,145 lines** in app.js
- **2,600 lines** in styles.css
- **12 serverless functions** (Vercel Hobby limit: 12)
- **9 genres, 28 sub-genres** in taxonomy
- **~100 series overrides**, **~100 book tag overrides**, **50+ series descriptions**
- **3 users** + guest mode
- **5-tier** URL resolution chain
- **91-day** auth token (auto-refreshed monthly)
