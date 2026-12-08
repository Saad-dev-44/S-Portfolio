# Saad Bhalil — Architect · Engineer · Closer

> Software that sells, built like zellige. One rule, a thousand pieces.

A hand-built portfolio for a builder who architects like an engineer, ships data platforms that stay correct under failure, and closes like an operator. The concept comes from Fès: a *maâlem* is a master of zellige, the craft where one geometric rule, applied with discipline, produces walls of thousands of hand-cut pieces. Every section of the site carries that idea: structure, precision, and work that pays.

No templates, no UI kits, no animation or 3D libraries: React, TypeScript, CSS, raw WebGL2 and a few hundred lines of geometry.

**Stack:** Vite 8 · React 19 · TypeScript (strict) · plain CSS · raw WebGL2 · hand-written canvas loops
**Weight:** about 105 KB of gzipped JS for the first load. The eight systems load lazily as you scroll toward them.
**Backend:** none. It's a static site and deploys anywhere.

---

## The gate

The first visit of a session opens on a workshop gate tiled in zellige: the wall boots behind it (shaders compiled, tiles cut, eight systems woken, the lantern lit), a seam of light flares down the middle, and the two doors swing open onto the hero. Any key or click walks straight in. It never shows twice in a session and is skipped entirely under `prefers-reduced-motion`.

## One rule, everywhere

Every ornament on the page comes from one function — Hankin's star, `ρ = r·cosθ / cos(θ − π/n)`. Section emblems (each section has its own fold), the zellige friezes between sections, the four process figures that cut a star step by step, the engagement seals, the brief that fills in a star as you answer, the lead-score ring, the cursor and the gate doors are all drawn from that one rule. Nothing is an icon pack.

## The hero: a lantern-lit zellige wall

The hero is a pointed horseshoe arch opening onto a zellige wall at night. The wall isn't an image: it's computed live with **Hankin's "polygons in contact" method (1925)** on the 4.8.8 Khatam tiling, triangulated on the CPU and shaded in a single WebGL2 draw call. Each tile has its own glaze tilt, a bevel, grout and black strapwork. A pierced brass lantern follows your cursor and throws star-shaped light across the tiles. When the page opens, the tiles are set one by one from the centre outward. Without WebGL it falls back to Canvas2D.

## Tailored to the reader

One click (Founder · Growth lead · CTO · Hiring) re-composes the page: the intro is rewritten, the systems are re-ordered by what that reader values, and the recommended engagement changes. The choice is stored on the visitor's own device and feeds the lead-scoring engine.

## The eight systems

| # | System | What it proves |
|---|---|---|
| SYS-00 | **Zellige Engine** | Computational geometry and graphics. Six regular tilings (Khatam, Rosette, Sunburst, Garden, Honeycomb, Darj), one contact angle θ, five palettes from Fès to Chefchaouen, daylight or lantern light, a "show the rule" overlay and PNG export. Geometry rebuilds in a few milliseconds. |
| SYS-01 | **Funnel Engine** | Revenue modelling. Pick a business type, pull the levers (ad spend, cost per click, landing-page conversion, close rate, deal value, churn) and see clients, revenue, LTV:CAC and 12-month profit update live, with particles flowing through the funnel. |
| SYS-02 | **Load Lab** | Distributed systems. A load balancer, servers, a cache and a database, simulated as M/M/1 queues. Spike the traffic, click a server to kill it, and watch health checks, autoscaling and latency recover. |
| SYS-03 | **Split Mind** | Experimentation. A Bayesian A/B testing engine (Beta posteriors, Monte Carlo P(B>A), expected loss) with a minimum-sample guard, so it won't let you ship a winner on noise. |
| SYS-04 | **Copy Forge** | Conversion copywriting. Paste a headline and it scores clarity, specificity, emotion and friction, then suggests concrete rewrites and hooks. |
| SYS-05 | **Lead Radar** | Sales ops. The site scores **you**, the visitor, in real time (Cold → Warm → Hot → Sales-ready), names your persona and the next best action. It only uses data on your own device, and a wipe button clears it. |
| SYS-06 | **This Site** | Engineering transparency. Live FPS, DOM nodes, heap, JS bytes, the real build size and commit hash injected at build time, an architecture diagram and decision records (ADRs). |
| SYS-07 | **Data River** | Big data and stream processing. A partitioned event log feeding a consumer group: range assignment, offset commits every second, stop-the-world rebalances and a viral shop that melts one hot partition. Kill a consumer in at-least-once mode and watch uncommitted events replay into double-counted revenue; switch to exactly-once and pay ~15% throughput for correctness. A real **HyperLogLog** (p = 12, 4 KB) and **Count-Min sketch** (4 × 2048) run on every generated event and are checked live against the exact answer, next to a tumbling-window SQL query and a p99 freshness meter. |

Around them: **The rule** (Hankin's construction drawn live: drag to change θ and watch one octagon become a different star), a force-directed skill graph with **data at the core** (streaming, Spark, lakehouse, warehousing, dbt, orchestration, CDC, sketches, ML features) wired into architecture, engineering, growth and sales, a **Certificate of Mastery** where every discipline links to a running system, the process, three engagements built on pricing psychology, and a 4-step qualifier that turns into a ready-to-send brief.

## Secrets 🕵️

| Trigger | What happens |
|---|---|
| `X` | **X-Ray mode.** Every persuasion decision on the page gets annotated: pattern interrupts, objection handling, decoy pricing, anchoring… |
| `B`, the Konami code (↑↑↓↓←→←→BA) or `sudo psychopath` in the terminal | **Blueprint / psychopath mode.** The whole site turns into a technical drawing (the zellige wall included, as construction lines), with every element outlined and measured under your cursor. |
| `⌘K` / `Ctrl+K`, `/` or `` ` `` | **Terminal.** Try `help`, `whoami`, `systems`, `open loadlab`, `score`, `stack`, `manifesto`, `hire`, `rm -rf /`… |
| DevTools console | Run `hire()`. |

### Achievements 🏅

Ten medals are hidden in the site, each drawn as its own star: light the wall with the lantern, bend the rule, open X-Ray, go Blueprint, open the terminal, kill a live node on purpose, run three systems, run all eight, enter the Konami code, and commission a piece. They're kept on the visitor's device; type `achievements` in the terminal to see which are left, and the footer keeps count.

---

## Make it yours: edit before deploying

All the copy is in **one file: `src/content/profile.ts`**. Search it for `EDIT ME`:

- [ ] **`email`**: currently `hello@saadbhalil.com` (a placeholder). Set your real address; the contact brief is sent there.
- [ ] **`whatsapp`**: optional. Use digits only in international format, e.g. `2126XXXXXXXX`. If left empty, it stays hidden.
- [ ] **`socials`**: add your LinkedIn / X URLs. Empty links aren't rendered.
- [ ] **`offers`**: your real services and prices. The current ones are reasonable starting points, not facts.
- [ ] **`offersNote.guarantee`**: the risk-reversal promise. Only keep it if you'll honour it.
- [ ] **`availability`**: "Taking 2 new builds for Q1". Keep it true.
- [ ] **`mastery`**: the disciplines on the certificate. Keep each one linked to real proof.
- [ ] **`personas`**: the four reader profiles, their intro text and the offer each one sees first.
- [ ] **`index.html`**: once deployed, change `./og.png` in the `og:image` and `twitter:image` tags to an absolute URL (`https://your-domain/og.png`). Most social platforms ignore relative image URLs.

## Run it locally

Requires Node 22.12+.

```bash
npm install
```

```bash
npm run dev
```

Production build (typecheck + bundle into `dist/`), then preview it:

```bash
npm run build
```

```bash
npm run preview
```

## Deploy

### GitHub Pages (already set up)

`.github/workflows/deploy.yml` builds and publishes the site on every push to `main`.

1. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Merge this branch into `main`, or run the workflow by hand from the **Actions** tab ("Deploy to GitHub Pages" → *Run workflow*).
3. The site goes live at `https://<your-username>.github.io/S-Portfolio/`.

`vite.config.ts` uses `base: './'`, so the same build works under a sub-path or on a custom domain.

### Vercel / Netlify / Cloudflare Pages

Import the repo. Vercel detects Vite on its own (build `npm run build`, output `dist`).
**No environment variables needed:** it's a static site with no backend, API keys or secrets.

---

## Project map

```
src/
  content/profile.ts   ← every word on the site
  sections/            Hero, Thesis (the rule), Systems, Arsenal, Mastery, Process, Offers, Contact, Footer
  systems/             the eight live systems (each one is a lazy chunk)
  zellige/             geometry.ts (Hankin's method, 6 tilings, palettes), gl.ts (WebGL2 renderer + arch), Wall.tsx (hero),
                       ornament.tsx (the shared kit: Emblem, Frieze, Field, hankin())
  components/          Nav, Terminal, X-Ray, Blueprint, Boot (the gate), Cursor, Toasts, Medals, LeadPill…
  lib/                 store (20-line global state), hooks, stats (Bayesian math), leads (scoring engine), persona, achievements
  styles/              tokens → base → shell → sections → systems → ornament
vite.config.ts         includes a small plugin that measures the real bundle and injects it into SYS-06
```

Accessibility and performance: every canvas pauses when it's off-screen or the tab is hidden; `prefers-reduced-motion` turns off the heavy animation; the custom cursor only appears on precise pointers; there's a `<noscript>` fallback.

---

Built line by line. © Saad Bhalil.
