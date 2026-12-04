# Pathflow website

Pathflow's static flagship homepage presents website design, software engineering, automation, CRM and data work. It also features the product portfolio, selected client work and engineering articles. Node 24 and npm 11 are known to work. Astro 7 requires Node 22.23.4 or later.

## Local development

```sh
npm install
npm run dev
```

Open the printed local URL. The development scene inspector at `/lab/ecosystem` scrubs the cinematic introduction and edits its keyframes, photographic planes, camera and shader settings. It exports JSON for review. Apply approved settings in `src/scene/sequence.ts`. The route is available in development.

The inspector’s **Ambient background** controls scrub and edit the field behind the homepage. Apply environmental settings in `src/scene/environment.ts`. Canvas quality adapts to the viewport and the field draws only while scroll, pointer or settings are changing. Reduced motion and browsers without WebGL use a static contour wash.

```sh
npm run check
npm run build
npm run preview
npm test
```

The Playwright configuration uses Chrome at its usual Windows installation path. Set `CHROME_PATH` to another Chromium executable when needed. Start the development server before running tests. Set `PATHFLOW_TEST_URL` if the server uses a different port.

The canonical site is configured in `astro.config.mjs`. `src/content.config.ts` validates build-time content, and the shared editorial layout applies canonical URLs, social metadata, breadcrumbs and JSON-LD. Published entries generate static pages at their canonical paths. Previously published articles, topic archives and retained pages are shipped in the same artifact. Drafts and experiments stay out of routes, sitemaps and public discovery files.

Run `npm run build` and `npm run validate:seo` to check the static SEO and migration contract. The manual [Pages workflow](.github/workflows/deploy-pages.yml) publishes the flagship artifact. The [production inventory and route ownership plan](docs/seo-migration.md) documents the edge route, verification and rollback. The [content backlog](docs/content-backlog.md) records the publication evidence required for each planned page.

## Product gallery lab

The product gallery lives in the homepage portfolio at `/#products`. Use the exhibit index, arrow keys, previous and next buttons, or drag the room. Smaller screens, reduced motion and browsers without WebGL use the horizontal HTML catalogue. The homepage loads the 3D scene as the portfolio approaches the viewport.

Use the development-only `/lab/product-gallery` route to adjust the geometry, camera, floor, lighting and interaction live. Apply changes in `src/gallery/settings.ts`. `src/content/products.json` supplies the gallery, portfolio, related content and public catalogue. Replace the temporary 540 × 810 WebP covers in `src/gallery/art/` using the IDs in `src/gallery/catalog.ts`. The public `/products.json` and `/llms.txt` include verified, published products.

The six cover images were generated together using ImageGen and cropped into individual WebP files. The source prompt follows.

> Original abstract editorial artwork for a set of Pathflow software gallery exhibit covers. Output one square contact sheet of exactly six panels, 3 columns by 2 rows, no divider gaps, no margins. Each individual panel has a 2:3 upright portrait aspect ratio and independent composition. No letters, numbers, typography, logos, interfaces, or watermarks. Each panel reserves the lower fifth for legible title lettering that will be added later, so darker with low-detail there. Art direction: modernist architectural still-life photographs and tactile geometric objects, elegant negative space and muted illumination, painstakingly realistic materials and subtle film grain. Six distinct palettes and motifs: TOP LEFT: Acquisitions, a folded/pleated brushed teal metal ribbon in soft green-blue pools of shadow, a folded sculpture with directional upward drive. TOP MIDDLE: Dataloader, interleaved stacks of blue optical glass and translucent slabs in indigo shadow, a precise mechanical transfer rhythm. TOP RIGHT: Documents, staggered ivory paper sheets and crisp stone forms emerging from warm charcoal shadow, quiet sense of structure. BOTTOM LEFT: Conversations, two interleaving oxidized copper shells opposite one another, dark wine and warm clay, tactile and spare. BOTTOM MIDDLE: Campaigns, concentric violet optical apertures as quiet sculptural rings, desaturated lilac and plum shadow. BOTTOM RIGHT: Forms, an ordered array of precision-cut moss-green translucent apertures, green-charcoal depth, a tactile architectural model. Photography-level material detail; gentle highlights; no neon, pop colors, cyberpunk imagery or UI. Respect exact 3x2 geometry and keep shapes within each panel.

## Scene and assets

The opening collage recomposes into an architectural spread, an alpine tonal study, a workflow spread, an orbital interlude and the editorial handoff. The native scroll position drives the shared GSAP timeline in `src/scene/director.ts`. The keyframes in `src/scene/sequence.ts` place the photographic planes, chapter copy and project studies. `/lab/ecosystem` can inspect the boundaries and intermediate frames and edit the linework, crop, layer order and editorial positions. The sequence pairs the existing Farm Financing Ontario website capture with three intake steps from the published case study.

At narrower or shorter viewports, under reduced motion, and without JavaScript, the chapters render as static editorial compositions. On desktop, `alpine-tones.webp` supplies a contour overlay when WebGL is unavailable. It was generated from 21 luminance levels in `alpine-relief.webp`, the same photograph-derived source the shader samples. The road and building annotations trace visible features in their photographs. The wave curves and orbital graticule are visual studies. The canvas caps drawing-buffer pixels and draws only when the visible stage changes.

The responsive alpine, ocean and orbital variants, plus the source-derived alpine relief texture, are listed in `src/scene/assets.ts`. The ocean and Earth planes request higher resolution as their scenes approach. For a later alpine replacement, keep the 3:2 framing, a recognizable summit and readable lower ridges, and the steel-blue grade. Use one source frame for each group of variants and regenerate the grayscale relief and fallback contours so both follow the same photograph.

The featured project screenshot in `public/images/farm-financing-ontario.webp` shows the real public client site. The intake diagram follows the published [Pathflow case study](https://getpathflow.com/work/farm-financing-ontario/).

### Hero image prompts

The artwork was created with the built-in ImageGen tool. Each contact sheet was cropped into independent image planes.

> Use case: photorealistic-natural. Asset type: single four-frame photographic contact sheet for Pathflow's editorial homepage collage, to be cropped into four separate site image planes. Generate one landscape 3:2 image divided into an exact 2-by-2 grid at the center boundaries with no margins or gutter. Each quadrant is a separate full-bleed photograph; keep subjects contained within their quadrant. Top left: a dramatic jagged snow-covered alpine summit and windswept clouds, medium distance, mountain silhouette peaks in the center of its frame. Top right: severe angular concrete brutalist architecture seen from below at a corner, cool gray concrete and deep shadow against clouds. Bottom left: a winding empty two-lane road curving through a dark rocky alpine valley, shot at an elevated angle, dusk, no vehicles or lights. Bottom right: a dark curling ocean wave and finely detailed white sea spray, close-up. These are four realistic editorial location photographs with fine film grain and shared color grading, deep inky near-black shadows, desaturated midnight and steel blue, luminous cool highlights. Preserve image readability in each tile. Natural lighting, cinematic contrasts, premium photography. No type, graphic overlays, logos, marks, human figures, colored streaks or UI.

> Use case: photorealistic-natural. Generate a landscape 3:2 photographic contact sheet, exact 2 by 2 quadrants with no margins, for independently cropped decorative imagery on an editorial engineering website. Top left: Earth photographed from low orbit at night, the curved limb and tiny city lights glowing in the lower half of that quadrant, true-to-life scale and natural color. Top right: luminous silver-blue thundercloud banks viewed from a plane in deep twilight. Bottom left: close aerial view of rocky folded ridges with alluvial natural erosion channels, desaturated navy-gray. Bottom right: macro aerial photograph of a deeply striated glacial terrain resembling fine topographic contours, blue slate. Shared grading: midnight blue and cool desaturated steel, natural photographic lighting, very deep but readable shadows, no text, devices, diagrams, colored streaks, artificial overlays, or branding.

> Asset type: photographic alpine landscape for the Pathflow cinematic homepage. Image 1 is the edit target. Reproduce this same specific frame as a larger, sharper, high-resolution editorial photograph, maintaining the precise 3:2 composition, the jagged main summit slightly right of center, lower ridges, steep snowfields, cloud placement and direction, midnight navy shadows, muted steel-blue grade, and luminous overcast clouds. Preserve recognizability of the exact silhouette and framing, as this frame will continuously transform at different scales on one webpage. Recover subtle crisp rock and snow detail and natural film grain. Keep the photographic contrast and color restrained. No design elements or text.

The ocean and orbit source frames were expanded with the built-in ImageGen tool. Their responsive WebP variants live under `public/images/` as `ocean-scene-*.webp` and `orbit-scene-*.webp`.

> Edit target is the existing Pathflow ocean photograph. Reproduce this same specific 3:2 frame at higher detail. Keep the curling dark steel-blue wave, crest location, the bright foam mass on the right and dark waves and shadow on the left, framing and direction. Natural steel navy and pale silver foam, contrast and detail, realistic photography, sea spray. Preserve the visual identity of the original frame throughout a responsive site where it enlarges. No text, graphics, people or extra objects.

> Edit target is the existing Pathflow Earth from orbit image. Recreate this exact nighttime photograph at larger resolution, retaining the thin desaturated blue curve across the upper quarter, black space at the top, sparse warm glowing cities in central foreground, no stars or spacecraft, dark steel-blue and near-black desaturated palette. Editorial natural realistic low orbit photograph. Landscape 3:2 with extra dark space above and land and cloud below if needed; preserve original scene identity and curve. No text or graphics.
