# Saad Bhalil — Portfolio (V6 · three of me)

**Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator**

**Three interfaces, one record.** A switch at the centre of the nav changes who you are talking to:

- **Saad — the Human:** ivory, ink and oxblood. A monograph you'd hand to a CFO, with Fig. 1 as the exhibit. This is the default.
- **Saad — the Psychopath:** the *Memory Palace*. A 3D world behind the whole page, and scroll is the walk. The panel stands as a gate and opens as you pass. Then an enfilade of arches, glazed dado, lanterns, a vitrine per system and the last room at the contact section. Narrator, live floor plan, synthesized sound.
- **Saad — the Alien:** a holographic HUD. The panel arrives as a hologram, scroll flies you down a tunnel of eight-pointed rings toward an eclipse, and headlines decode out of noise.

Each switch has its own View Transition: a curtain falls (Human), a blade cuts (Psychopath), or an iris opens where you clicked while the old screen collapses like a CRT (Alien). A name card lands with each switch. Deep link: `?as=human|psycho|alien`. Reduced motion or no WebGL2 keeps the tokens and drops the worlds.

A workshop, not a brochure. Ten live systems run in the visitor's tab. Fig. 1 is a zellige panel
built as real 3D geometry, which you can pull apart into an exploded axonometric view. The page
watches politely, and nothing leaves the tab.

**Stack:** Next.js 16 (App Router, static export) · React 19 · strict TypeScript · global CSS design
tokens · three.js / React Three Fiber / drei for Fig. 1 · hand-written Canvas 2D for the systems.
No animation or UI libraries.
**Hosting:** Vercel (static files, no backend, no environment variables required).

---

## Edit before going live

All copy lives in **`src/content/profile.ts`**:

- [ ] `contactInfo.telegram`: your Telegram handle, without the `@` (currently `your_handle`).
- [ ] `offers`: prices and scopes are starting points. Set your real ones.
- [ ] `profile.availability`: keep it true.
- [ ] Custom domain: Open Graph uses Vercel's production URL automatically. Set `NEXT_PUBLIC_SITE_URL` if you add a domain.

The email (`saadbhl.n1@gmail.com`) and phone/WhatsApp (`+212 712 355 597`) are already set. There are
no GitHub or LinkedIn links anywhere.

## What's on the page

| | |
|---|---|
| **Gate** | Reads the visitor's display, clock, cores, GPU and language locally, then states "transmitted: 0 bytes". |
| **Fig. 1** (`src/zellige/solid.ts`, `Assembly.tsx`) | Hankin outlines → mitred grout joint → chamfered glaze → body, clipped to a pointed arch, in one draw call. Pieces fly in on load. **E** toggles the exploded view with layer callouts. Without WebGL it falls back to the flat V3 wall. |
| **Systems** | SYS-00 Zellige Engine · 01 Funnel Engine · 02 Load Lab · 03 Split Mind · 04 Copy Forge · 05 Lead Radar · 06 This Site · 07 Data River · **08 Red Team** (AI attack/defence evaluation) · **09 Risk Engine** (position sizing, liquidation, Monte Carlo). Each sits in a machined chassis that turns to face the pointer and squares up when you reach inside. |
| **Observer** | Crosshair cursor with live coordinates, a telemetry rail (time observed, depth, section, hesitations) and two remarks it can't keep to itself. |
| **Range** (`sections/Range.tsx`) | The value chain from diagnosis to scale, where a consultant, an agency and a sales hire each stop, and four columns (Architecture · Engineering · Business · Sales) with what you hold and proof links into the systems. |
| Kept from V3 | Persona re-composition, X-Ray annotations, Blueprint mode, ⌘K terminal, achievements, lead scoring, the brief. |

## Architecture

```
src/
  app/            layout (fonts, metadata, global CSS), page (static crawler shell + client app), icon, 404
  App.tsx         the client app (rendered client-only via next/dynamic)
  content/        profile.ts: every word on the site
  sections/       Hero · Thesis · Systems · Arsenal · Mastery · Process · Offers · Contact · Footer
  systems/        the ten live systems, each its own lazy chunk
  world/          the Memory Palace: rail (scroll → walk), palace (geometry), scene (per-frame), Narrator, Plan, sound
  alien/          the alien world: hologram, ring tunnel, warp field, eclipse
  zellige/        geometry.ts (Hankin construction) · solid.ts (3D pieces) · Assembly.tsx (R3F) · Wall/gl (2D fallback)
  components/     Boot (gate) · Observer · Cursor · Nav · Terminal · XRay · Medals · Toasts · ui
  lib/            identity (the three of me + transitions), store, hooks, lead model, achievements, stats, format
  styles/         tokens · base · shell · sections · systems · ornament
```

## Commands

```bash
npm ci
npm run dev       # http://localhost:3000
npm run lint
npm run build     # static export to out/
```
