// Headliner: the scroll picks the act; one spring moves names and burgers together, so a change never jumps, even when it is turned round halfway.
(() => {
  const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const small = matchMedia('(max-width: 759px)').matches;
  const infs = $$('.inf'), acts = $$('.act'), dots = $$('.bill__dots button'), box = $('.bill__names'), bill = $('.bill');
  const names = [["Rock 'n' roll", 'burgers'], ...infs.slice(1).map(x => [x.dataset.name, 'burger'])];
  const els = names.map(lines => { const d = document.createElement('div'); d.className = 'nm'; d.innerHTML = lines.map(l => `<span>${[...l].map(c => `<i>${c}</i>`).join('')}</span>`).join(''); box.append(d); return d; });
  // each line is sized to fill the width, and the whole name to fit the height
  const fit = () => els.forEach(d => {
    const W = box.clientWidth - parseFloat(getComputedStyle($('.bill__foot')).left) * 2, H = box.clientHeight * (small ? .4 : .75), sp = [...d.children];
    sp.forEach(x => { x.style.fontSize = '100px'; x.style.width = 'max-content'; });
    const sz = sp.map(x => W / x.offsetWidth * 100), tot = sz.reduce((a, b) => a + b * .83, 0), k = Math.min(1, H / tot);
    sp.forEach((x, i) => { x.style.fontSize = sz[i] * k + 'px'; });
  });
  fit(); document.fonts && document.fonts.ready.then(fit); addEventListener('resize', fit);
  let at = 0; dots[0].setAttribute('aria-current', 'true');
  const anim = root.classList.contains('motion') && window.gsap && window.ScrollTrigger;
  if (!anim) els[0].classList.add('is-on');
  // pos is the act on stage as a number (1.5 = halfway from 1 to 2); goal is where it should be
  let pos = -1, goal = -1, v = 0, moving = false;
  const clamp = x => Math.max(0, Math.min(1, x)), letters = els.map(d => [...d.children].map(l => [...l.children]));
  const draw = () => {
    acts.forEach((a, k) => { const d = k - pos, n = Math.abs(d); gsap.set(a, { x: d * innerWidth * (small ? 1.15 : .8), rotation: d * 9, scale: 1 - n * .14, autoAlpha: clamp((1 - n) / .4) }); });
    els.forEach((x, k) => { const d = k - pos, n = Math.abs(d); x.classList.toggle('is-on', n < 1); if (n < 1) letters[k].forEach(l => l.forEach((c, i) => { const t = i / (l.length - 1); c.style.transform = `translateY(${Math.sign(d) * 190 * clamp((n - .35 * (d > 0 ? 1 - t : t)) / .65)}%)`; })); });
  };
  const tick = (_, ms) => {
    for (let left = Math.min(ms, 50) / 1000; left > 0; left -= .004) { const dt = Math.min(left, .004); v += (36 * (goal - pos) - 12 * v) * dt; pos += v * dt; }   // critically damped: no bounce
    if (Math.abs(goal - pos) < .0005 && Math.abs(v) < .002) { pos = goal; v = 0; moving = false; gsap.ticker.remove(tick); films(); }
    draw();
  };
  const show = j => {
    if (anim && goal !== j) { goal = j; if (!moving) { moving = true; gsap.ticker.add(tick); } films(); }
    if (j === at) return; at = j;
    infs.forEach((x, k) => x.classList.toggle('is-on', k === j)); dots.forEach((x, k) => x.setAttribute('aria-current', k === j));
    if (!anim) { els.forEach((x, k) => x.classList.toggle('is-on', k === j)); acts.forEach((x, k) => x.style.visibility = k === j ? 'visible' : 'hidden'); }
  };
  // The turning film of each burger. Safari needs HEVC, the others WebM; if the film has no see-through ground here, the photo stays.
  let near = false, paused = false; const vids = [], ext = /apple/i.test(navigator.vendor) ? '.mp4' : '.webm', stop = $('.bill__pause');
  const film = k => {
    if (!acts[k] || vids[k] || (navigator.connection && navigator.connection.saveData)) return;
    const f = vids[k] = document.createElement('video'); Object.assign(f, { muted: true, loop: true, playsInline: true, preload: 'auto', src: acts[k].dataset.spin + (small ? '-s' : '') + ext }); f.setAttribute('playsinline', ''); f.setAttribute('muted', '');
    f.addEventListener('loadeddata', () => {
      const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(f, 0, 0, 8, 8);
      try { if (x.getImageData(0, 0, 1, 1).data[3] > 40) return f.remove(); } catch (e) { return f.remove(); }
      f.ok = true; stop.hidden = false; films();
    }, { once: true });
    f.addEventListener('playing', () => acts[k].classList.add('is-spinning'));
    acts[k].append(f);
  };
  const films = () => { if (!anim || !near) return vids.forEach(f => f.pause()); const g = Math.max(goal, 0); film(g); film(g + 1); vids.forEach((f, k) => { if (f.ok && !paused && Math.abs(k - pos) < 1.001 && (k === g || moving)) f.paused && f.play().catch(() => {}); else f.pause(); }); };
  stop.addEventListener('click', () => { paused = !paused; stop.classList.toggle('is-paused', paused); stop.setAttribute('aria-label', paused ? 'Start the spinning burgers' : 'Pause the spinning burgers'); films(); });
  const go = j => { if (!anim) return show(j); const top = bill.offsetTop + (bill.offsetHeight - innerHeight) * ((j + .5) / acts.length); window.__lenis ? __lenis.scrollTo(top, { duration: 1.1 }) : scrollTo({ top, behavior: 'smooth' }); };
  dots.forEach((d, j) => d.addEventListener('click', () => go(j)));

  if (!anim) return;
  draw();
  new IntersectionObserver(([e]) => { near = e.isIntersecting; films(); }, { rootMargin: '-1px 0px' }).observe(bill);
  ScrollTrigger.create({ trigger: bill, start: 'top 72%', once: true, onEnter: () => goal < 0 && show(0) });
  ScrollTrigger.create({ trigger: bill, start: 'top top', end: 'bottom bottom', onUpdate: s => show(Math.min(acts.length - 1, Math.floor(s.progress * acts.length))) });
  if (matchMedia('(hover: hover) and (min-width: 900px)').matches) {
    const hx = gsap.quickTo('.bill__acts', 'x', { duration: 1.2, ease: 'power3.out' }), hy = gsap.quickTo('.bill__acts', 'y', { duration: 1.2, ease: 'power3.out' }), nx = gsap.quickTo(box, 'x', { duration: 1.6, ease: 'power3.out' });
    $('.bill__pin').addEventListener('pointermove', e => { const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; hx(x * 46); hy(y * 26); nx(x * -22); });
  }
})();
