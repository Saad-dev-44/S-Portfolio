# Saad Bhalil — the expert

**Systems for companies: blockchain rails, SaaS platforms, growth engines, operating models.**

One record, built three ways. The switch at the bottom of the screen ("Built by") does not recolour the site: it swaps it for a different product, built the way that mind would build it. A corporate site you scroll, an interrogation you answer, an observatory you navigate. Deep link: `?as=human|psycho|alien`.

## The 3D is the work

There is no decorative 3D. Every site is built around **the Twin** (`src/twin`): a live architecture model of a real system, floors stacked in depth, and every module shaped like what it is (a database is a banded cylinder, a gateway a hexagon, a ledger a chain of blocks, money a stack of coins, an outside provider a globe, a service a rack unit, a client a device). Hover any module for its role, stack and live numbers. Flow lines carry dashes and packets at the rate the system is actually running, and each module's floor outline lights up in its state (hot, down, guarded). The camera fits the whole system into the space each page leaves it, so it is never cropped behind a panel. On the human site the model becomes each project's architecture as you scroll past it; in the interrogation your answer puts it on the table; in the observatory you fly to it. In a lab, the project's engine drives it: a forged signature turns the gate red, a lying sequencer is caught by the watcher, a rogue tenant heats up the rate limiter, a launch-day crowd melts the database.

## The five systems (the proof)

Five working products in `src/projects`, each a full lab (`#lab-<id>`): a story in steps, the twin, a console, and controls to break it yourself. No client logos and no invented results: every number the sites quote is measured by these engines, in the browser.

Every lab also runs **on the visitor's own numbers** (the button top right, `src/projects/*/…Yours.tsx`): their figures in, a result they can download as a PDF and forward internally, and "Send this to Saad", which closes the lab and attaches the summary to their enquiry. Nothing leaves the browser until they press send.

| Lab | Your numbers |
| --- | --- |
| Ledgerline | Payments a month, ticket, card and FX fees, settlement days, gas → fees per year today vs on a batch rail, cost per payment, cash freed |
| Meterline | MRR, usage share, retries, idempotency, overage, proration → billed twice / never billed per year; upload a usage CSV and get the exact duplicates per customer |
| Signal | Paste or upload weekly spend per channel and sales → a marketing mix model (adstock + saturation, scored on unseen weeks): return per channel, next-dollar return, a better split of the same budget |
| Boardroom | Cash, revenue, growth ± uncertainty, churn, margin, costs, hires → odds of running out in 12/24/36 months, when to start raising, the raise that makes 24 months safe, what the hires cost in risk |
| Surge | Normal peak, expected surge, boot time, revenue per hour, cache, replicas → what breaks first, pages failed and revenue at risk, the warm-up plan, what it costs |

| System | Discipline | What it is | Measured |
| --- | --- | --- | --- |
| **Ledgerline** | Blockchain | A rollup-style settlement rail. Real ECDSA P-256 wallets (WebCrypto), a signature/nonce/balance gate, a sequencer that seals blocks with SHA-256 Merkle roots of payments and state, inclusion proofs, a watcher that re-executes and reverts a lying operator, and a settlement cost model. | proof in 6 hashes, cost per payment ÷54 at batch 64 |
| **Meterline** | SaaS | Multi-tenant usage billing: 12 tenants on 3 plans, network retries, idempotency store, per-tenant token buckets, queueing latency vs SLO, prorated mid-month upgrades, invoices line by line. | $3,278 overbilled without idempotency; 11 of 11 tenants hurt by one rogue, 0 with limits |
| **Signal** | Digital marketing | 40,000 simulated customer journeys across 5 channels with a known truth. Last/first/linear/Markov attribution vs holdout tests, response curves, a greedy budget optimiser. | last click over-credits search +143%; holdout −4%; +29% sales, same budget |
| **Boardroom** | Business systems | A driver-based operating model (marketing → leads → reps with ramp → deals → churn → cash) run as 1,000 Monte Carlo futures over 36 months, with a fan chart and levers. | 43% of futures run out of cash; 86% after "cut marketing"; 8% after the plan |
| **Surge** | Engineering | Launch-day capacity: an hour of traffic through web, API and database as M/M/c queues (Erlang C, backlog and timeout above capacity), an autoscaler that arrives late, a database that does not scale, cache, replicas, warm-up to the forecast, losing a zone at the peak, load shedding. | 96% of pages fail at 12× with a typical setup; 0% with cache, replicas and a warm-up that costs ~$60 for the hour |

## The three sites

| Build | What it is |
| --- | --- |
| **The Human** (default) | A corporate site: cool grey, ink, one cobalt accent. The twin sits beside the text and becomes each system as you read. Problem, measured proof, what a client walks away with, "Run it live", and "I need this" which pre-fills the application. Then method, engagements, questions, and what happens after you write. |
| **The Psychopath** | **An interrogation, not a page.** Nothing scrolls. "Sit down." Five questions, one at a time, under a flickering lamp, with a whole company on the table behind them: hover an answer to the first and the table becomes that system. Your answers pick the case that is opened, the offer that is prescribed and the brief you sign. **The rules nobody else plays by:** every answer is timed and commented on, what you *almost* answered (hovered, then didn't pick) goes in your file, your last answer is sealed with SHA-256 *before* you give it and revealed after, leaving with your cursor stops you ("NOT YET."), switching tabs changes the title to *I can still see you*, copying text signs it, seven seconds of stillness gets a guess about you, and the prescription shows the lever it pulls. You sign the confession by hand and can take your file as a PNG. "Just show me the files" skips the questions. |
| **The Alien** | **An observatory, not a page.** Nothing scrolls. A 4D organism holds the centre; the five systems orbit it and stop when your hand is on one. Point at one and the organism takes its shape; open it and the viewport becomes that system's live holographic architecture. Everything else is reached through the ship's console, which takes typed commands (`help`, `scan`, `3`, `price`, `translate`, `transmit`, `/` to focus, Esc for orbit). **Its protocol:** numbers in base six (point to translate, or type `translate`), your device scanned and read back to you, your hand's speed dilates its time (γ live), text bends toward your cursor, stillness draws it closer, and nothing is transmitted without your hand. |

## Offers (no prices)

Three engagements in `src/content/profile.ts`: **The X-Ray** (start here), **The Build** (most chosen, scarce slots), **The Partner** (by invitation). No price on the site, by design: each offer is built to start a conversation, and every call to action leads to the application form (email, WhatsApp or Telegram, pre-written).

## Layout

```
src/
  app/            Next.js App Router (static export)
  App.tsx         the shell: loads the current site, dock, lab host
  shell/          Dock (identity switch), LabHost (#lab-<id>), brief → email/WhatsApp/Telegram, GLGuard
  twin/           TwinScene (R3F: module kit per kind, floors, flow shader, fitted camera, skins steel/blood/holo), TwinFlat (no-WebGL diagram), graphs, state
  projects/       ledger, meter, signal, boardroom, surge (engine + lab + your-numbers each), lab/ (shell, Yours, theme, twin stage)
  sites/
    human/        HumanSite
    psycho/       PsychoSite (the interrogation), script (questions, remarks, prescription), room (the rules), traits, parts
    alien/        AlienSite (the observatory + console), HyperScene (4D), parts (cipher, base six, scan)
    shared.ts     twin per site, scroll → graph, application store
  content/        profile.ts (facts, contact, offers) · work.ts (the five systems)
  lib/            identity, store, format
```

## Without WebGL

Locked-down company laptops and remote desktops often have no WebGL. Every 3D layer checks first (`src/shell/GLGuard.tsx`) and sits inside an error boundary: the twin becomes a flat diagram of the same architecture (`src/twin/TwinFlat.tsx`), the labs keep running, and nothing else changes.

## Edit before going live

Search `src/content/profile.ts` for `EDIT ME`. Each one is a promise the site makes in your name:

- `availability` and `nextOpening()`: build slots and the next start month (by default, next month).
- `offersNote.guarantee`: the X-Ray money-back promise.
- `afterSend`: same-day reply, 30-minute call, written scope within 48 hours.
- `faq`: NDA, code ownership, working with the client's team, hours.

The "your numbers" tools make assumptions a buyer may quote back to you; they are written in each PDF's notes (e.g. a 40% price gap on plan changes in Meterline, a stack shaped like the demo in Surge). Check you are comfortable defending them.

Contact is direct only: email, phone/WhatsApp and Telegram (@saadtheone). Telegram cannot pre-fill a message, so its button copies the brief and opens the chat.

## Commands

```bash
npm ci
npm run dev       # http://localhost:3000
npm run lint
npm run build     # static export to out/
```
