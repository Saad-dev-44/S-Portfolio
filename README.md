# Saad Bhalil — Portfolio (V5)

**Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator**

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
| Kept from V3 | Persona re-composition, X-Ray annotations, Blueprint mode, ⌘K terminal, achievements, lead scoring, the brief. |

## Architecture

```
src/
  app/            layout (fonts, metadata, global CSS), page (static crawler shell + client app), icon, 404
  App.tsx         the client app (rendered client-only via next/dynamic)
  content/        profile.ts: every word on the site
  sections/       Hero · Thesis · Systems · Arsenal · Mastery · Process · Offers · Contact · Footer
  systems/        the ten live systems, each its own lazy chunk
  zellige/        geometry.ts (Hankin construction) · solid.ts (3D pieces) · Assembly.tsx (R3F) · Wall/gl (2D fallback)
  components/     Boot (gate) · Observer · Cursor · Nav · Terminal · XRay · Medals · Toasts · ui
  lib/            store, hooks, lead model, achievements, stats, format
  styles/         tokens · base · shell · sections · systems · ornament
```

## Commands

```bash
npm ci
npm run dev       # http://localhost:3000
npm run lint
npm run build     # static export to out/
```
