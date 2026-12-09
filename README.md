# Saad Bhalil — Portfolio

**Full-Stack Systems Architect · AI & Web3 Strategist · Growth Operator**

An architectural, dark-mode portfolio built around one continuous 3D object: a liquid-obsidian monolith that responds to the cursor and moves through the page as you scroll.

**Stack:** Next.js 16 (App Router, static export) · React 19 · strict TypeScript · CSS Modules + design tokens · three.js / React Three Fiber / drei · custom GLSL · Lenis · GSAP ScrollTrigger
**Backend:** none. It's a static site that deploys to GitHub Pages, Vercel, Netlify or any CDN.

---

## Edit before deploying

All copy lives in **`src/content/site.ts`**. Search it for `EDIT ME`:

- [ ] `contact.telegramHandle`: your Telegram handle, without the `@`.
- [ ] `identity.availability`: keep it true.
- [ ] `work.projects`: entries `02` (Adversarial Eval Harness) and `03` (Execution Console) are **placeholder slots** with illustrative metrics. Replace their copy and figures with real ones (or set different projects). Entries `01` and `04` are based on systems from the previous version of this site.
- [ ] `NEXT_PUBLIC_SITE_URL` (or the fallback in `src/app/layout.tsx`): your final domain, used for absolute Open Graph URLs.

The email (`saadbhl.n1@gmail.com`) and phone/WhatsApp (`+212 712 355 597`) are already set.

## Architecture

```
src/
  app/                 layout (fonts, metadata, global shell), page, icon, 404
  content/site.ts      every word on the site
  styles/
    variables.css      design tokens: colour, type scale, space, motion, layers
    globals.css        reset, primitives, reveal hooks
  sections/            Hero · Thesis · Capabilities · Work (+ WorkList) · Contact
  components/
    scene/             SceneRoot (tiering + lazy WebGL) · Experience (R3F canvas)
                       choreography.ts (scroll poses) · shaders.ts (GLSL)
    layout/            SmoothScroll (Lenis ⇄ GSAP) · RevealController · Preloader · Header · Footer
    cursor/            Cursor (dot + damped ring, morphs on links and labels)
    ui/                Split · Magnetic · Button · SectionHead · Glyph · Spotlight · ProjectVisual · CopyButton · LocalTime
  lib/                 experience store (DOM ⇄ WebGL), device tiering, motion, intro, lenis
```

Every component has its own `.module.css`; all values come from `variables.css`. No Tailwind and no UI kit.

### The monolith

- **Geometry:** an icosphere projected onto a superellipsoid. The exponent `k` morphs it from a pebble (k = 2) to an architectural block (k ≈ 8). It's then stretched, twisted around Y and displaced by simplex noise. Normals are rebuilt in the vertex shader by finite differences, so lighting stays exact under any deformation.
- **Shading:** black chrome with a procedural photo studio: a key softbox, a champagne rim strip, a top panel and a horizon line, all sampled by reflection direction. No HDRI, no environment map, no post-processing.
- **Motion:** each section has a pose (position, scale, k, twist, noise, dim, ring tilt). The object damps toward the pose under the viewport's centre line and blends into the next one as it approaches. Cursor position adds parallax and moves the studio lights; scroll velocity adds a little kinetic distortion.
- **Performance:** `dpr={[1, 2]}`, adaptive via `PerformanceMonitor`. The WebGL chunk is loaded lazily, only on devices that will run it. Geometries are disposed on unmount. Phones get lighter geometry and fewer particles. Reduced motion, data saver, very low-end hardware or no WebGL2 get a static CSS monolith instead.

### Motion system

- **Lenis** drives scrolling from GSAP's ticker, so ScrollTrigger and the WebGL scene read one synchronised position.
- **RevealController** choreographs declarative attributes (`data-split`, `data-reveal`, `data-scrub`, `data-rule`), which keeps the sections themselves server components.
- Reveal states are only hidden when JavaScript is running and motion is allowed, so the page always reads without JS.

## Run it

Requires Node 20.9+.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run lint && npm run build
```

`npm run build` writes the static site to `out/`.

## Deploy

**GitHub Pages:** `.github/workflows/deploy.yml` builds on every push to `main` and injects the repository sub-path automatically. In the repository settings, go to Settings → Pages → Source and choose **GitHub Actions**.

**Vercel / Netlify:** import the repository. No environment variables are required; optionally set `NEXT_PUBLIC_SITE_URL`.

---

© Saad Bhalil
