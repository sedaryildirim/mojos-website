# Mojo's website

Mojo's, rock 'n' roll burgers: 4 branches on 2 islands (Chaloklum and Thong Sala on Koh Phangan, Lamai and Nathon on Koh Samui).

A static one-page site with no build step: `index.html`, `css/`, `js/` (GSAP, ScrollTrigger and Lenis in `js/vendor/`), `fonts/` (self-hosted) and `img/`. GitHub Pages serves it from `main`.

It is a preview for now: `robots.txt` and the robots meta tag keep search engines away until it moves to its own domain. The design source is in the CDC Google Drive, under `Websites/Mojos/` (`PRODUCT.md`, `DESIGN.md` and the mock-ups).

## Versions
- **v2.2** (tag `v2.2`, 14 Dec 2026): v2.1 with the Headliner moving one burger per swipe or scroll, and quicker changes.
- **v2.1** (tag `v2.1`, 14 Dec 2026): v2 with still photos of the burgers instead of the turning films.
- **v2** (tag `v2`, 14 Dec 2026): v1 plus the Headliner section, five turning burgers with giant names. The turning films in `video/` are AI-made from our real burger photos (front real, sides and back invented).
- **v1** (tag `v1`, commit `e1202bd`): the site before the Headliner.

Go back to v1 without losing v2:

```
git rm -rq . && git checkout v1 -- . && git commit -m "Back to v1" && git push
```

Return to v2 the same way, with `v2.2` (latest), `v2.1` (still photos, old scrolling) or `v2` (turning burgers) in place of `v1`.
