# Saad Bhalil — the expert

**Systems for companies: blockchain rails, SaaS platforms, growth engines, operating models.**

One record, built three ways. The switch at the bottom of the screen ("Built by") does not recolour the site: it swaps it for a different site, built the way that mind would build it. Deep link: `?as=human|psycho|alien`.

## The 3D is the work

There is no decorative 3D. Every site is built around **the Twin** (`src/twin`): a live architecture model of a real system, layers stacked in depth, modules you can hover for their role, stack and live numbers, and packets that flow at the rate the system is actually running. As you scroll past a project, the model becomes that project's architecture. In a lab, the project's engine drives it: a forged signature turns the gate red, a lying sequencer is caught by the watcher, a rogue tenant heats up the rate limiter.

## The five systems (the proof)

Five working products in `src/projects`, each a full lab (`#lab-<id>`): a story in steps, the twin, a console, and controls to break it yourself. No client logos and no invented results: every number the sites quote is measured by these engines, in the browser.

| System | Discipline | What it is | Measured |
| --- | --- | --- | --- |
| **Ledgerline** | Blockchain | A rollup-style settlement rail. Real ECDSA P-256 wallets (WebCrypto), a signature/nonce/balance gate, a sequencer that seals blocks with SHA-256 Merkle roots of payments and state, inclusion proofs, a watcher that re-executes and reverts a lying operator, and a settlement cost model. | proof in 6 hashes, cost per payment ÷54 at batch 64 |
| **Meterline** | SaaS | Multi-tenant usage billing: 12 tenants on 3 plans, network retries, idempotency store, per-tenant token buckets, queueing latency vs SLO, prorated mid-month upgrades, invoices line by line. | $3,278 overbilled without idempotency; 11 of 11 tenants hurt by one rogue, 0 with limits |
| **Signal** | Digital marketing | 40,000 simulated customer journeys across 5 channels with a known truth. Last/first/linear/Markov attribution vs holdout tests, response curves, a greedy budget optimiser. | last click over-credits search +143%; holdout −4%; +29% sales, same budget |
| **Boardroom** | Business systems | A driver-based operating model (marketing → leads → reps with ramp → deals → churn → cash) run as 1,000 Monte Carlo futures over 36 months, with a fan chart and levers. | 43% of futures run out of cash; 86% after "cut marketing"; 8% after the plan |
| **Simulacra** | Engineering | Deterministic simulation of a 5-node Raft cluster in a worker: thousands of universes, one stale read, shrunk and replayed, then fixed with ReadIndex. | ~1 in 130 universes break; 0 in 20,000 with the fix |

## The three sites

| Build | What it is |
| --- | --- |
| **The Human** (default) | A corporate site: cool grey, ink, one cobalt accent. The twin sits beside the text and becomes each system as you read. Problem, measured proof, what a client walks away with, "Run it live", and "I need this" which pre-fills the application. Then method, engagements, questions, and what happens after you write. |
| **The Psychopath** | The room. Red twin under a scanning blade, a CRT, a reticle with a ghost of your own hand, and a live file on you with a heartbeat. **The rules nobody else plays by:** leaving with your cursor stops you ("NOT YET."), switching tabs changes the title to *I can still see you*, copying text signs it, scrolling too fast flashes the screen, hesitating over a button is counted, a prediction is sealed with SHA-256 before you choose and opened after, and the offers show the lever they pull on you. You sign the brief by hand. |
| **The Alien** | First contact. A 4D tesseract sliced by your scroll, then the holographic twin. **Its protocol:** numbers are written in base six (hover for yours), your device is scanned and read back to you, scrolling fast dilates its time (γ shown live), the text bends around your cursor like a gravity lens, and if you stop moving the organism comes closer. Transmissions are encoded in its glyphs. |

## Offers (no prices)

Three engagements in `src/content/profile.ts`: **The X-Ray** (start here), **The Build** (most chosen, scarce slots), **The Partner** (by invitation). No price on the site, by design: each offer is built to start a conversation, and every call to action leads to the application form (email, WhatsApp or Telegram, pre-written).

## Layout

```
src/
  app/            Next.js App Router (static export)
  App.tsx         the shell: loads the current site, dock, lab host
  shell/          Dock (identity switch), LabHost (#lab-<id>), brief → email/WhatsApp/Telegram, GLGuard
  twin/           TwinScene (R3F: modules, flows, skins steel/blood/holo), TwinFlat (no-WebGL diagram), graphs, state
  projects/       ledger, meter, signal, boardroom, simulacra (engine + lab each), lab/ (shell, theme, twin stage)
  sites/
    human/        HumanSite
    psycho/       PsychoSite, room (the rules), traits (reading the visitor)
    alien/        AlienSite, HyperScene (4D)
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

Contact is direct only: email, phone/WhatsApp and Telegram (@saadtheone). Telegram cannot pre-fill a message, so its button copies the brief and opens the chat.

## Commands

```bash
npm ci
npm run dev       # http://localhost:3000
npm run lint
npm run build     # static export to out/
```
