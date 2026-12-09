# Saad Bhalil — the expert

**Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator**

One record, built three ways. The switch at the bottom of the screen ("Built by") does not recolour the site: it swaps it for a different site, built the way that mind would build it.

| Build | What it is |
| --- | --- |
| **The Human** (default) | A corporate-grade monograph. Glass gyroscope hero (four rings, one per discipline), the practice, the full chain from diagnosis to sale, every instrument, a live Unit Economics model embedded in the page, engagements, and a brief form. Lenis + GSAP ScrollTrigger + SplitText. |
| **The Psychopath** | An investigation wall. Pan and zoom a 4000×2800 cork board: polaroid of the subject, a file on *you* read from your own browser, four case files, ten exhibits (the instruments, opened as manila folders), ransom-note prices, index-card procedure and red string. Contact is an interrogation room: one question at a time under one lamp. |
| **The Alien** | An operating system. It boots, a living particle organism runs it, four disciplines run as parallel processes, the instruments are apps in draggable windows, and there is a terminal. It has its own script, Xeno, drawn for this site: switch the translator off to read the OS in it, hover anything to decode. On phones it becomes a home screen with full-screen sheets. |

Each switch has its own View Transition (curtain, blade, iris/CRT) and a name card. Deep link: `?as=human|psycho|alien`. Reduced motion or no WebGL2 keeps every site and drops the 3D.

## The ten instruments

Shared by all three builds and re-skinned by each (paper in the wall, neon in the OS). Every one runs real maths in the browser, has scenarios, export and share links (`#tool-<id>`), and a table view for every chart.

| Pillar | Instrument | The question it answers |
| --- | --- | --- |
| Architecture | Capacity Planner | Will it hold on launch day, and what will it cost? (M/M/c queues per instance, zone-failure sizing, DB load, cost per million) |
| Architecture | Stream Pipeline Designer | Can the pipeline keep up at 8 p.m. on a Friday? (a day of traffic simulated minute by minute: lag, drain time, partitions) |
| AI | LLM Eval Harness | Can someone talk our assistant into leaking data? (7 attack families × defence stacks, Wilson intervals, stack search) |
| AI | Agent Cost Router | Why is the AI bill this high, and what can we cut? (routing strategies, cascade with verifier recall) |
| Markets | Risk Engine | How big can this position be without ending the account? (sizing, liquidation, Monte Carlo ruin) |
| Markets | AMM Liquidity Lab | Is providing liquidity here income or a slow leak? (slippage, exact concentrated IL, fee APR, break-evens) |
| Growth | Unit Economics Model | Does every new customer make us money, and when? (36-month cash, payback, tornado) |
| Growth | Experiment Designer | Is this test worth running, and did it win? (power, sample size, readout) |
| Sales | Pipeline Forecaster | Will we hit the number this quarter? (Monte Carlo over the deal table) |
| Sales | Offer Lab | Will they read it, and what will they pay? (headline analysis and offer value) |

## Layout

```
src/
  app/            Next.js App Router (static export). layout loads fonts + shell + kit CSS
  App.tsx         the shell: loads the current build, preloads the other two, lead engine, dock
  shell/          Dock (identity switch), sites loader, brief → email/WhatsApp/Telegram, GL tier, #tool routing
  sites/
    human/        HumanSite, Gyro (R3F), motion (Lenis + GSAP)
    psycho/       PsychoSite, board (pan/zoom camera, strings), Profile, Interrogation
    alien/        AlienSite (window manager), os (kernel store), Organism (GLSL points),
                  Terminal, script (translator sweep), xeno.woff2 (scripts/xeno-font.py)
  tools/          kit (Ui, Chart, kit.css) · models (pure maths) · ten tool components · registry
  content/        profile.ts (facts, contact, prices) · site.ts (disciplines, chain, method, voices)
  lib/            identity, store, leads, stats, format
```

## Edit before going live

All in `src/content/profile.ts`: the Telegram handle (`telegram`), the offers and prices, and `availability`. Contact is direct only: email, phone/WhatsApp and Telegram. No social profiles anywhere, by design.

## Commands

```bash
npm ci
npm run dev       # http://localhost:3000
npm run lint
npm run build     # static export to out/
```

To regenerate the Xeno typeface: `pip install fonttools brotli && python3 scripts/xeno-font.py src/sites/alien/xeno.woff2`.
