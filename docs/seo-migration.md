# Pathflow production inventory and migration

Observed December 4, 2026. The original flagship source is `PathflowSystems/PathFlow-website` at `bbcdb10`. The repository contains the route, article, case study and topic definitions, static assets, and its existing Pages workflow. Acquisitions has its own repository and history. [Original flagship repository](https://github.com/PathflowSystems/PathFlow-website), [Acquisitions repository](https://github.com/vbnovikov/pathflow-acquisitions-website).

[Production inventory](production-inventory.json) records the observed HTTP results, canonical declarations, metadata, JSON-LD types, internal links, visible asset references, RSS entries and legacy aliases. The sample combines sitemap entries, the public navigation, Firecrawl discovery, direct origin responses and the original repository. It establishes the observed route set. Search Console data, backlink history and edge request logs can reveal additional URLs before cutover. [Live sitemap](https://getpathflow.com/sitemap.xml), [live feed](https://getpathflow.com/feed.xml).

## Route ownership

| Owner | Candidate handling |
| --- | --- |
| Flagship | `pathflow-website-v2` serves the homepage and all 58 other previously published flagship routes. The build includes all nine journal articles, 29 topic archives, `/feed.xml` and the known published assets at their existing paths. Three new pages cover the solutions and integrations directories and HighLevel. |
| Acquisitions marketing | The existing Worker matches `getpathflow.com/acquisitions*`. Keep the entire match with that Worker, including its explicit handling of invalid paths, HTML, redirects, assets, pricing and sitemap. The landing page canonical ends with `/`. The other three canonicals have no trailing slash. |
| Application hosts | Keep application traffic on its current host. The public destination for Acquisitions is the marketing page. `acquisitions.getpathflow.com` remains its application URL. |
| Original aliases | The route policy issues HTTP `301` on both slash variants of the 14 aliases recorded by the original repo. Production currently returns a slash-normalization `301` followed by a `200` alias page for those observed no-slash requests. The candidate resolves each alias directly to the existing final canonical. |
| Duplicate and unknown URLs | Normalize known flagship directory and `index.html` variants with a permanent `308`. Preserve the two existing homepage fragments `#care` and `#connections`. Unknown flagship paths return `404` with the static error document. |

The [migration manifest](../migration/manifest.json) lists the observed route set and its handling. The [route policy](../migration/route-policy.mjs) implements the redirect response and upstream selection. Keep Acquisitions first in the routing order. The existing independent Worker owns its redirects, and the Acquisitions contact Worker keeps its separate origin. [Acquisitions sitemap](https://getpathflow.com/acquisitions/sitemap.xml), [Acquisitions router configuration](https://github.com/vbnovikov/pathflow-acquisitions-website/blob/main/workers/acquisitions-router/wrangler.toml).

The `/sitemap.xml` address is a sitemap index for the complete flagship and the independently maintained Acquisitions sitemap. Each HTML canonical belongs in one child sitemap. The original RSS address serves the nine published items. The Astro build includes `404.html` and all known existing flagship pages and assets. The previously published body snapshots in `src/content/published/` use the editorial layout with the original links, headings and sources, and load without the original application bundle.

## Preflight and cutover

1. Build the candidate and run `npm run validate:seo`. This checks the generated routes, all same-site links, metadata, JSON-LD, sitemap ownership, production indexing boundaries, and the redirect policy.
2. Run the manual GitHub Pages workflow. Validate the artifact behind `pathflow-flagship-router` on its preview hostname, which serves `X-Robots-Tag: noindex, nofollow`. The router uses the project Pages origin for every flagship request and the existing Acquisitions service binding for its independent prefix.
3. Run `npm run verify:cutover -- https://<preview>`. This checks the full known page set plus real redirects, existing assets, child sitemaps, RSS and 404s. Review title, content and social-image parity for updated pages.
4. Attach the router to `getpathflow.com/*`. The existing `getpathflow.com/acquisitions*` route remains with its Worker. Run the same HTTP verification against the apex and inspect crawler responses. Check Search Console, referrals and edge logs for previously unknown URLs.

GitHub Pages serves the Astro artifact. The edge implements permanent redirects and serves the flagship’s HTTP 404 response. Production traffic requires only the new Pages artifact and the separate Acquisitions Worker. Rollback removes the `getpathflow.com/*` route for `pathflow-flagship-router` while preserving the more specific Acquisitions route.

## SEO and crawler observations

- The scanned flagship sitemap contained 59 URLs and the separate Acquisitions sitemap contained four. The nine article links also appeared in RSS. The current root sitemap is a URL set. It did not advertise the Acquisitions sitemap as a child. [Flagship sitemap](https://getpathflow.com/sitemap.xml), [Acquisitions sitemap](https://getpathflow.com/acquisitions/sitemap.xml).
- Sampled production pages returned distinct metadata and JSON-LD for services, articles, the case study and destination pages. The legacy alias response and its final canonical need separate checks. The unknown flagship URL returned HTTP `404` with a `noindex` directive.
- The live robots response includes a Cloudflare-managed `Content-Signal` with `search=yes`, `ai-train=no` and `use=reference`. It lists user-agent exclusions, including GPTBot and ClaudeBot. Authenticated read-only checks confirmed managed robots and the `disallow` training setting. The zone reported disabled general AI-bot, AI-search and crawler protection settings, and had no custom request-firewall entrypoint. The public origin returned `200` for Googlebot, Bingbot, GPTBot, OAI-SearchBot and Claude-SearchBot header samples, and `403` for ClaudeBot and PerplexityBot header samples. The cause of the `403` responses is unverified. [Live robots.txt](https://getpathflow.com/robots.txt).
- Before cutover, use the zone’s bot and WAF events to verify actual crawler requests. Header-only probes do not establish verified-crawler access. Check that intended search crawlers can retrieve HTML and sitemaps, that the agreed training exclusions remain in force, and that preflight hosts are private or send a `noindex` response header. `llms.txt` and the JSON product catalogue supplement the indexable pages and links.
