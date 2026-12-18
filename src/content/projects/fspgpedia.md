---
title: "FSPGpedia"
slug: "fspgpedia"
summary: "Static digital encyclopedia, strict YAML/Zod data pipeline, and build-time historical scoring engine indexing 791 pages and 614 congregations for Festival Seni Pemuda Gereja (FSPG) GMIM."
date: 2026-11-15
status: "live"
liveUrl: "https://fspgpedia.web.id"
liveLabel: "Live site"
repoUrl: "https://github.com/poquyu/FSPGpedia"
stack: ["Astro 7", "TypeScript", "Tailwind CSS v4", "Zod", "YAML", "Node.js"]
metrics:
  - label: "Static pages"
    value: "791"
  - label: "Congregations"
    value: "614"
  - label: "Regions"
    value: "139"
  - label: "Official series"
    value: "128"
coverImage:
  src: "/images/projects/fspgpedia/01-home-desktop.png"
  alt: "FSPGpedia desktop homepage showing global search, 2026 frontispiece card, and edition archive"
  caption: "FSPGpedia desktop homepage with instant client-side search, top-3 leaderboard preview, and edition index."
---

## 1. Overview & problem statement

Every year, **Festival Seni Pemuda Gereja (FSPG) GMIM** brings together hundreds of church youth congregations across North Sulawesi to compete in choir series (*Big Choir, Small Choir, Equal Choir, Male Choir*), *Vocal Group*, *CCPG* (Biblical quiz), *Band Rohani*, *Teater Rohani*, *Tarian Kreatif*, *Rebana*, *Banners*, *Youth Singer*, *Kolintang*, and *Masamper*.

Despite the scale and cultural importance of the event, historical competition information was fragmented:

- Final scores and medal standings lived inside ephemeral PDFs, Excel screenshots, or scattered social media posts.
- Venue locations, stage schedules (*urutan naik panggung*), official guidebooks (*Buku Panduan*), and livestreams were split across multiple links and committee accounts.
- Congregations had no unified way to look up their multi-year competition history, all-time best scores, or division (*Seri*) progression.

**The Goal:** Build a mobile-first, publicly accessible digital archive that consolidates multi-year FSPG results into one structured encyclopedia — running with **$0 runtime database costs**, strict data integrity, instant search, and an intentional visual identity suited to printed choir almanacs.

## 2. Project snapshot

| Metric | Value |
| --- | --- |
| Static Pages Built | **791 pages** (`astro build` in ~9.4s) |
| Canonical Congregations | **614** GMIM congregations (`src/data/jemaat.yaml`) |
| Church Regions (*Wilayah*) | **139** Wilayah GMIM |
| Archived Editions | **7 editions** (`2019`, `2021`, `2022`, `2023`, `2024`, `2025`, `2026`) |
| Official Competition Series | **128** official series (+ partial non-KPPS 2021 archive) |
| Ranked Congregations | **607** scored congregations in *FSPGpedia Score* |
| Tech Stack | Astro 7 (SSG), TypeScript, Tailwind CSS v4, Zod, YAML, Node.js |

## 3. System architecture & flat-file data design

Rather than provisioning and paying for a runtime database for an archival dataset that updates primarily around annual festival seasons, I architected FSPGpedia around **Git-versioned YAML flat files compiled into pure static HTML** via **Astro Content Collections**.

### Why static generation + strict build validation

- **Static edge delivery without server state:** Every congregation profile, edition portal, and division table pre-renders to static HTML, CSS, and JS.
- **Strict schema enforcement (`src/content.config.ts`):** Every YAML file under `src/data/events/` is validated against Zod schemas covering multiple distinct competition formats:
  - **Scored Tables (0–100):** Choirs, Vocal Group, Band, Teater, Tarian, Rebana, Banners, Kolintang, Masamper — including optional `raw_score` + `ibadah_buka` (`+2` opening service attendance bonus) and committee penalty notes.
  - **Knockout Brackets:** *CCPG* (`9 Besar → 3 Besar → Final`) storing team rosters (`participants`) and round-by-round point tallies (`rounds`).
  - **Grouped Finalists:** *Youth Singer* split cleanly into separate `Putra` and `Putri` top-10 rankings with individual singer names and preliminary scores.
  - **Stage Performance Schedules:** Detailed preparation, meditation, on-stage, and verification timestamps with break announcements.
  - **Partial Archive Flags:** Non-KPPS editions (`2021` pandemic special edition) are explicitly flagged (`is_partial: true`) so warning banners display automatically and unverified entries are excluded from official scoring.
- **Build-Time Referential Integrity (`src/lib/jemaatStats.ts`):** Every `jemaat_id` across all event YAML files is cross-checked against canonical slugs in `src/data/jemaat.yaml` during `npm run build`. Any typo or unmatched congregation immediately fails the build before broken links can reach production.

## 4. Data engineering & normalization pipeline

Historical FSPG recaps existed across inconsistent formats: multi-column PDFs, Excel tables, scanned scoreboard photos, and press recaps. Using custom Node.js extraction and verification scripts, I built a repeatable normalization workflow:

1. **Multi-Format Extraction:** Parsed PDF layouts (`2019`, `2024`, `2025`, `2026` official guides and recaps), spreadsheets (`2022`), and public archives (`2021`, `2023`) into normalized YAML files.
2. **Congregation Entity Resolution:** Audited and merged duplicate congregation variants across 139 Wilayah (for example, spelling discrepancies such as `Tara-Tara` vs `Taratara` and abbreviated congregation prefixes) into 614 canonical IDs.
3. **Chronological Profile Aggregation (`jemaatStats.ts`):** At build time, the compiler aggregates each congregation's full competition history (`614` individual `/jemaat/[slug]` pages), computing:
   - Total appearances & editions participated
   - Podium counts (`Juara 1 / 2 / 3`) and medal predicates (`Emas / Perak / Perunggu`)
   - All-time highest score with year, category, and link back to the event table
   - Latest known official KPPS *Seri* per choir category
   - Optional narrative biographies authored in Markdown (`src/content/jemaat-bio/<slug>.md`)

<figure>
  <img src="/images/projects/fspgpedia/04-jemaat-desktop.png" alt="Congregation profile page for GMIM Logos Kilu Permai" loading="lazy" />
  <figcaption>Congregation profile page for GMIM Logos Kilu Permai with wiki-style infobox, podium summary, and chronological competition history.</figcaption>
</figure>

## 5. Designing the *FSPGpedia Score* engine (`src/lib/fspgTier.ts`)

To answer a natural community question — *"Which congregations have performed most consistently across years and divisions?"* — I engineered **FSPGpedia Score**, a deterministic, build-time historical achievement index published at `/peringkat`.

Raw point sums quickly proved unfair in early prototypes: winning a small niche category or spamming many low-placing teams could outrank a `Big Choir Seri S` champion. I iterated through fairness audits with simulations until the scoring model reflected real FSPG competitive weight:

1. **Base Placement Points & 4-Tier Category Hierarchy:**
   - Base placement points (`Juara 1: 100`, `Juara 2: 75`, `Juara 3: 60`, `Rank 4–5: 40`, `Rank 6–10 / 9 Besar CCPG: 25`, `Gold outside Top 10: 15`, `Silver/Bronze/Participant: 5`).
   - Multiplied by category flagship weight:
     - **Big Choir:** `2.0×`
     - **Small / Equal / Male Choir:** `1.5×`
     - **Vocal Group:** `1.25×`
     - **All other categories:** `0.75×`
2. **Division (*Seri*) Multipliers:** `Seri S (2.5×)`, `Seri A1 (2.0×)`, `Seri A (1.5×)`, `Umum / Non-Seri (1.25×)`, `Seri B & CCPG Seri A/Umum (1.0×)`, `CCPG Seri B & Youth Singer (0.75×)`.
3. **Anti-Inflation & Field-Size Guards:**
   - **Top-50% filter:** Ranks `4–10` only earn tiered rank points if the entrant finished in the top half of active participants.
   - **Small-field guard:** Non-bracket events with fewer than `6` active teams apply a `0.75×` balancing factor.
   - **Best-team deduplication:** Sending multiple teams to the same division counts only the congregation's highest-scoring entry.
   - **Non-Top-10 participation cap:** Capped at the top `3` highest-scoring non-Top-10 entries per edition year.
   - **Partial-data exclusion:** Unverified/partial recaps (`is_partial: true`) earn `0` points.
4. **Recency Decay & Adaptive Tiering:**
   - **Poin Aktif** applies recency weights relative to the latest archived edition (`100%` current year, `75%` `-1y`, `50%` `-2y`, `25%` `-3y` and older), while **Poin Sepanjang Masa** preserves unweighted lifetime totals.
   - Scored congregations (`607`) are grouped into **`S` (18), `A` (73), `B` (182), and `C` (334)** using hybrid percentile + active-point minimums, accompanied by an explicit disclaimer that FSPGpedia Score is an independent index and **not** an official KPPS *Seri* assignment.

<figure>
  <img src="/images/projects/fspgpedia/03-peringkat-desktop.png" alt="Peringkat leaderboard displaying FSPGpedia Score tier cards and rankings" loading="lazy" />
  <figcaption>Peringkat leaderboard displaying FSPGpedia Score S/A/B/C tier distribution and searchable congregation rankings across 607 scored entries.</figcaption>
</figure>

## 6. UI architecture & "Warm Almanac" design system

The interface takes its visual direction from printed festival program books and choir almanacs:

- **Warm Paper Color System:** Uses warm ivory paper (`#f7f4ee`), `#fdfbf7` card surfaces, `#efe9df` inset controls, charcoal ink (`#1f1b16`), 8–10% hairlines, and royal cobalt (`#1d4ed8`) as the sole interactive UI accent.
- **Signature Visual Detail:** A `2px` Obor-amber rule (`#d97706`, drawn from the torch flame in the FSPGpedia emblem) anchors the header, the latest edition frontispiece, and `#1` podium entries.
- **Editorial Typography:** Pairs `Newsreader` (serif display titles) with `Instrument Sans` (body and UI controls) and `JetBrains Mono` (`tabular-nums` alignment for scores, ranks, years, and point totals), using sentence-case labels throughout.
- **Asymmetric Frontispiece Hero & Instant Search:** Organizes `/` into a 12-column desktop split pairing instant client-side global search (`/` keyboard shortcut) with a **2026 Frontispiece & Top-3 Sinode** preview card above the fold.
- **Responsive Mobile Navigation & Competition Ledgers:** Uses a dedicated toggleable `Menu` drawer on mobile for compact year and section navigation, and renders competition pages (`/[year]/[category]/[seri]`) as structured ledger tables with live medal filters, `Nilai Akhir vs Nilai Juri` score-mode switching, and interactive penalty breakdown tooltips.

<figure>
  <img src="/images/projects/fspgpedia/05-event-desktop.png" alt="Small Choir Seri S 2026 competition standings ledger" loading="lazy" />
  <figcaption>Small Choir Seri S (2026) standings ledger with top-3 podium cards, medal filters, and event metadata sidebar.</figcaption>
</figure>

<div class="case-figure-pair">
  <figure>
    <img src="/images/projects/fspgpedia/02-home-mobile.png" alt="FSPGpedia mobile homepage layout" loading="lazy" />
    <figcaption>Mobile homepage layout with compact header, search input, and 2026 frontispiece.</figcaption>
  </figure>
  <figure>
    <img src="/images/projects/fspgpedia/07-mobile-menu-open.png" alt="FSPGpedia mobile navigation drawer open" loading="lazy" />
    <figcaption>Toggleable mobile navigation drawer with direct edition switcher.</figcaption>
  </figure>
</div>

## 7. Technical SEO, discoverability & launch assets

To make FSPGpedia easily discoverable when youth singers and committee members search for past results:

- **Structured Data (`src/lib/seo.ts` & `BaseLayout.astro`):** Implemented `WebSite` + `Organization` JSON-LD on `/`, `Event` JSON-LD per edition hub (`dates`, `location`, `organizer`), and `BreadcrumbList` JSON-LD on every archive and congregation route.
- **Social Previews & Site Identity:** Generated custom `1200×630` JPEG Open Graph cards for the main portal and all 7 FSPG editions, paired with `site.webmanifest`, strict `og:site_name` / `application-name` alignment (`FSPGpedia`), and a dynamic `sitemap.xml` with build-date `<lastmod>` tags.
- **Automated Outreach Kit:** Built headless Chrome rendering pipelines to produce 12-slide KPPS/public presentation decks and Instagram Story showcase graphics directly from real mobile captures.

## 8. Key tradeoffs & lessons learned

- **Flat Files vs. Runtime Database:** Storing 130+ competition files in Git-tracked YAML eliminated server hosting costs, guaranteed instant static builds, and gave every correction a transparent commit diff. The tradeoff is that non-technical contributors submit corrections via the maintainer rather than a live CMS — mitigated by clear contact channels and modular YAML templates.
- **Iterative Fairness Over Naive Math:** First-draft scoring formulas heavily over-rewarded volume participation. Running simulations against real congregation histories caught edge cases early (like multi-team division entries, tiny 3-team brackets, and non-Choir point inflation) before public release.
- **Honesty With Partial Archives:** Early historical editions (`2021`) lacked official KPPS recaps. Rather than omitting the edition or presenting press fragments alongside verified KPPS scores, marking it explicitly (`is_partial: true`) with prominent notices and excluding it from `FSPGpedia Score` preserved both historical completeness and leaderboard trust.

## Explore the project

- **Live Website:** [https://fspgpedia.web.id](https://fspgpedia.web.id)
- **GitHub Repository:** [https://github.com/poquyu/FSPGpedia](https://github.com/poquyu/FSPGpedia)
