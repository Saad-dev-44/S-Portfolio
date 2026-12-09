# Saad Bhalil — the expert

**Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator**

One record, built three ways. The switch at the bottom of the screen ("Built by") does not recolour the site: it swaps it for a different site, built the way that mind would build it.

| Build | What it is |
| --- | --- |
| **The Human** (default) | A corporate-grade monograph. The headline runs across a glass gyroscope; under it, proof measured on the visitor's own device. Then the four builds as dark chapters (case, architecture, decisions, and the product itself running inline), the practice, the chain from diagnosis to sale, every instrument, engagements with a "price it yourself" link into Closer, and a brief form. Lenis + GSAP ScrollTrigger + SplitText; magnetic buttons, pointer-lit cards, spines that draw as you read. |
| **The Psychopath** | An investigation wall. The lamp flickers on and he walks you round the board, narrating (once per visit, skippable). Pan and zoom a 4000×3700 cork board: polaroid of the subject, a file on *you* read from your own browser, four case files, ten exhibits, ransom-note prices, red string that draws itself, and four taped-off crime scenes: the builds, opened as dossiers with the live product inside. The lamp follows your hand and the shadows swing; a UV torch shows what he wrote in invisible ink. Contact is an interrogation room. |
| **The Alien** | An operating system. It boots, the organism gathers itself out of scattered dust, and first contact decodes on screen. Windows grow out of the icon that summoned them, and the organism changes shape for whatever is on top (torus, double helix, galaxy, lattice). The Specimens app holds the four builds, alive, with vital signs measured on this machine; the top bar shows them live. Its own script, Xeno, with a translator; a terminal (`specimens`, `open helm`). On phones it becomes a home screen with full-screen sheets. |

Each switch has its own View Transition (curtain, blade, iris/CRT) and a name card. Deep link: `?as=human|psycho|alien`. Reduced motion or no WebGL2 keeps every site and drops the 3D.

## The four builds (the proof)

Four working products that live in `src/builds`. No client logos and no invented results: each one runs in the visitor's browser, and the numbers every site shows are benchmarks run on the visitor's own device a few seconds after load (`src/builds/proof.ts`). Deep link: `#build-<id>`.

| Build | Pillar | What it is |
| --- | --- | --- |
| **Helm** | Markets | A limit order book and matching engine: integer ticks, price-time priority, partial fills, lazy-deletion cancels, self-trade prevention and a pre-trade risk gate, trading against a simulated market around a hidden fair value. Benchmarks itself (orders/s, p50/p99 latency). |
| **Oracle** | AI | A retrieval engine over this site: BM25 with stemming, synonyms and title boosts, extractive answers with highlighted terms and cited sources, and a live evaluation (recall@1, recall@3, MRR) whose misses are left in. |
| **Relay** | Architecture | An event log in a Web Worker: partitions as ring buffers, consumer groups, rebalancing, three backpressure policies, hot keys, per-key ordering checks. Kill a consumer at peak and watch nothing get lost. |
| **Closer** | Sales | A proposal engine: five discovery answers in, three priced options out (effort or value share, never below the floor), ROI and payback for each, terms, and a printable proposal. It says so when an option does not pay for itself. |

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
  builds/         the four products (helm, oracle, relay, closer: engine + UI each), meta, registry,
                  proof (on-device benchmarks), useProof, useBuildRoute, builds.css
  sites/
    human/        HumanSite, Builds (chapters), Gyro (R3F), motion (Lenis + GSAP)
    psycho/       PsychoSite, board (pan/zoom camera, strings), Scenes, Theatre (tour, lamp, UV), Profile, Interrogation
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
