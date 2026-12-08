# Saad Bhalil — Systems Architect × Growth Operator

> No degree. So the portfolio *is* the diploma: six live systems you can poke, stress and break.

A hand-built portfolio for a self-taught developer who thinks like an architect and sells like an operator. No templates, no UI kits, no animation libraries: React, TypeScript, CSS and a few hundred lines of math.

**Stack:** Vite 8 · React 19 · TypeScript (strict) · plain CSS · hand-written canvas loops
**Weight:** about 115 KB of gzipped JS across 9 chunks. The six systems load lazily as you scroll toward them.
**Backend:** none. It's a static site and deploys anywhere.

---

## The six systems

| # | System | What it proves |
|---|---|---|
| SYS-01 | **Funnel Engine** | Revenue modelling. Pick a business type, pull the levers (ad spend, cost per click, landing-page conversion, close rate, deal value, churn) and see clients, revenue, LTV:CAC and 12-month profit update live, with particles flowing through the funnel. |
| SYS-02 | **Load Lab** | Distributed systems. A load balancer, servers, a cache and a database, simulated as M/M/1 queues. Spike the traffic, click a server to kill it, and watch health checks, autoscaling and latency recover. |
| SYS-03 | **Split Mind** | Experimentation. A Bayesian A/B testing engine (Beta posteriors, Monte Carlo P(B>A), expected loss) with a minimum-sample guard, so it won't let you ship a winner on noise. |
| SYS-04 | **Copy Forge** | Conversion copywriting. Paste a headline and it scores clarity, specificity, emotion and friction, then suggests concrete rewrites and hooks. |
| SYS-05 | **Lead Radar** | Sales ops. The site scores **you**, the visitor, in real time (Cold → Warm → Hot → Sales-ready), names your persona and the next best action. It only uses data on your own device, and a wipe button clears it. |
| SYS-06 | **This Site** | Engineering honesty. Live FPS, DOM nodes, heap, JS bytes, the real build size and commit hash injected at build time, an architecture diagram and 6 decision records (ADRs). |

Around them: a scroll-lit thesis, a Venn diagram of the three skill sets, a force-directed skill graph, a tongue-in-cheek "University of Shipping Things" transcript, the process, three offers built on pricing psychology, and a 4-step lead qualifier that turns into a ready-to-send brief.

## Secrets 🕵️

| Trigger | What happens |
|---|---|
| `X` | **X-Ray mode.** Every persuasion decision on the page gets annotated: pattern interrupts, objection handling, decoy pricing, anchoring… |
| `B`, the Konami code (↑↑↓↓←→←→BA) or `sudo psychopath` in the terminal | **Blueprint / psychopath mode.** The whole site turns into a technical drawing, with every element outlined and measured under your cursor. |
| `⌘K` / `Ctrl+K`, `/` or `` ` `` | **Terminal.** Try `help`, `whoami`, `systems`, `open loadlab`, `score`, `stack`, `manifesto`, `hire`, `rm -rf /`… |
| DevTools console | Run `hire()`. |

---

## Make it yours: edit before deploying

All the copy is in **one file: `src/content/profile.ts`**. Search it for `EDIT ME`:

- [ ] **`email`**: currently `hello@saadbhalil.com` (a placeholder). Set your real address; the contact brief is sent there.
- [ ] **`whatsapp`**: optional. Use digits only in international format, e.g. `2126XXXXXXXX`. If left empty, it stays hidden.
- [ ] **`socials`**: add your LinkedIn / X URLs. Empty links aren't rendered.
- [ ] **`offers`**: your real services and prices. The current ones are reasonable starting points, not facts.
- [ ] **`offersNote.guarantee`**: the risk-reversal promise. Only keep it if you'll honour it.
- [ ] **`availability`**: "Taking 2 new builds for Q1". Keep it true.
- [ ] **`transcript`**: the joke courses. Make sure each one maps to something you've actually done.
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
  sections/            Hero, Thesis, Systems, Arsenal, Transcript, Process, Offers, Contact, Footer
  systems/             the six live systems (each one is a lazy chunk)
  components/          Nav, Terminal, X-Ray, Blueprint, Boot, Cursor, Toasts, LeadPill…
  lib/                 store (20-line global state), hooks, stats (Bayesian math), leads (scoring engine)
  styles/              tokens → base → shell → sections → systems
vite.config.ts         includes a small plugin that measures the real bundle and injects it into SYS-06
```

Accessibility and performance: every canvas pauses when it's off-screen or the tab is hidden; `prefers-reduced-motion` turns off the heavy animation; the custom cursor only appears on precise pointers; there's a `<noscript>` fallback.

---

Built line by line. © Saad Bhalil.
