# Mojo's website

Mojo's, rock 'n' roll burgers: 4 branches on 2 islands (Chaloklum and Thong Sala on Koh Phangan, Lamai and Nathon on Koh Samui).

A static one-page site with no build step: `index.html`, `css/`, `js/` (GSAP, ScrollTrigger and Lenis in `js/vendor/`), `fonts/` (self-hosted) and `img/`. GitHub Pages serves it from `main` at https://mojosth.com (the `CNAME` file; DNS at Cloudflare, domain registered with ELITEWEB.Co / Wild West Domains). Search engines are allowed since v2.3. The design source is in the CDC Google Drive, under `Websites/Mojos/` (`PRODUCT.md`, `DESIGN.md` and the mock-ups).

## Versions
- **v2.8** (tag `v2.8`, 24 Dec 2026): review page at `/review/` (not in the sitemap, noindex) for the QR code on the review cards: one button per branch. The buttons open each branch on Google Maps until the direct Google review links are added.
- **v2.7** (tag `v2.7`, 20 Dec 2026): the new menu (19 Dec 2026 PDF, also at `/menu.pdf`) with a photo on every row; Headliner with 2 burgers, 2 hot dogs and 2 pizzas; new food section, table photo and share image. All real photos; Higgsfield only removed the backgrounds of the six Headliner dishes. When the menu changes, update the menu section, the Headliner prices, the food section and `menu.pdf` together.
- **v2.6** (tag `v2.6`, 16 Dec 2026): menu PDF at `/menu.pdf` (the v9 menu that matches the page) and a Download link in the menu section.
- **v2.5** (tag `v2.5`, 16 Dec 2026): SEO: `sitemap.xml` (named in `robots.txt`), share previews (`img/og-share.jpg`), site icons, branch details for Google (JSON-LD in `index.html`), own `404.html`.
- **v2.3** (tag `v2.3`, 16 Dec 2026): live on mojosth.com; `CNAME`, canonical link, search engines allowed. The old github.io address redirects there.
- **v2.2** (tag `v2.2`, 14 Dec 2026): v2.1 with the Headliner moving one burger per swipe or scroll, and quicker changes.
- **v2.1** (tag `v2.1`, 14 Dec 2026): v2 with still photos of the burgers instead of the turning films.
- **v2** (tag `v2`, 14 Dec 2026): v1 plus the Headliner section, five turning burgers with giant names. The turning films in `video/` are AI-made from our real burger photos (front real, sides and back invented).
- **v1** (tag `v1`, commit `e1202bd`): the site before the Headliner.

Go back to v1 without losing v2:

```
git rm -rq . && git checkout v1 -- . && git commit -m "Back to v1" && git push
```

Return to v2 the same way, with `v2.7` (latest), `v2.6` (old menu), `v2.1` (still photos, old scrolling) or `v2` (turning burgers) in place of `v1`.
