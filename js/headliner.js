// Headliner: the scroll picks the act; one spring moves names and burgers together, so a change never jumps, even when it is turned round halfway.
(() => {
  const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const small = matchMedia('(max-width: 759px)').matches;
  const infs = $$('.inf'), acts = $$('.act'), dots = $$('.bill__dots button'), box = $('.bill__names'), bill = $('.bill');
  const names = [["Rock 'n' roll", 'burgers'], ...infs.slice(1).map(x => [x.dataset.name, x.dataset.kind])];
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
    for (let left = Math.min(ms, 50) / 1000; left > 0; left -= .004) { const dt = Math.min(left, .004); v += (100 * (goal - pos) - 20 * v) * dt; pos += v * dt; }   // critically damped: no bounce
    if (Math.abs(goal - pos) < .0005 && Math.abs(v) < .002) { pos = goal; v = 0; moving = false; gsap.ticker.remove(tick); }
    draw();
  };
  const show = (j, to = j) => {   // j: the act named in the text; to: where the burgers stand (between two acts while a finger drags)
    if (anim && goal !== to) { goal = to; if (!moving) { moving = true; gsap.ticker.add(tick); } }
    if (j === at) return; at = j;
    infs.forEach((x, k) => x.classList.toggle('is-on', k === j)); dots.forEach((x, k) => x.setAttribute('aria-current', k === j));
    if (!anim) { els.forEach((x, k) => x.classList.toggle('is-on', k === j)); acts.forEach((x, k) => x.style.visibility = k === j ? 'visible' : 'hidden'); }
  };
  const pin = $('.bill__pin'), last = acts.length - 1, desk = matchMedia('(min-width: 760px) and (pointer: fine)').matches;
  const stride = () => (bill.offsetHeight - pin.offsetHeight) / last, topOf = j => bill.offsetTop + stride() * j, raw = () => (scrollY - bill.offsetTop) / stride(), place = () => Math.max(0, Math.min(last, raw()));
  // the act changes at once and the page follows underneath; until it has arrived, the scroll position has no say
  let busy = false;
  const step = j => { busy = true; show(j); __lenis.scrollTo(topOf(j), { duration: .7, force: true, lock: true, onComplete: () => { busy = false; } }); };
  const go = j => { if (!anim) return show(j); window.__lenis ? step(j) : scrollTo({ top: topOf(j), behavior: 'smooth' }); };
  dots.forEach((d, j) => d.addEventListener('click', () => go(j)));

  if (!anim) return;
  draw();
  ScrollTrigger.create({ trigger: bill, start: 'top 72%', once: true, onEnter: () => goal < 0 && show(0) });
  // touch: when the page comes to rest between two burgers, finish the move the swipe started
  let rest, held = false, from = 0;
  const settle = () => { clearTimeout(rest); if (!held) rest = setTimeout(() => {
    const p = place(), r = raw(), d = p - from, j = Math.abs(d) > .22 ? Math.max(0, Math.min(last, from + Math.sign(d) * Math.max(1, Math.round(Math.abs(d))))) : from;
    show(j); if (r > 0 && r < last && Math.abs(p - j) > .01) scrollTo({ top: topOf(j), behavior: 'smooth' });
  }, 140); };
  if (!desk) { document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) root.classList.remove('bill-hold'); }, true);   // links may travel past the stops
    addEventListener('touchstart', () => { root.classList.toggle('bill-hold', raw() < last + .02); held = true; from = Math.round(place()); clearTimeout(rest); }, { passive: true }); ['touchend', 'touchcancel'].forEach(t => addEventListener(t, e => { held = e.touches.length > 0; const r = raw(); if (r > 0 && r < last) settle(); }, { passive: true })); }
  ScrollTrigger.create({ trigger: bill, start: 'top top', end: 'bottom bottom', onUpdate: () => {
    if (busy) return; const p = place(), j = Math.round(p);
    if (desk) return show(j);
    show(j, p); settle();
  } });
  if (!desk) { root.classList.add('bill-snap'); [...acts.map((_, j) => `calc(var(--step) * ${j})`), 'calc(100% - var(--hh))'].forEach(top => { const m = document.createElement('div'); m.className = 'bill__stop'; m.style.top = top; bill.append(m); });   /* each burger, and the section after */ ScrollTrigger.refresh(); }
  // Wheel and trackpad: one gesture, one burger. A trackpad keeps sending, ever smaller, after the fingers lift: only a pause, a fresh push or a push held at full strength moves on.
  let lastT = 0, size = 0, peak = 0, stepT = 0, leaving = 0;
  window.__billWheel = ({ deltaY, event }) => {   // true = handled here, Lenis leaves it alone
    if (!event.type.includes('wheel') || event.ctrlKey || !deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY) || document.querySelector('dialog[open]')) return false;
    const now = event.timeStamp, d = Math.abs(deltaY), dir = Math.sign(deltaY), fresh = now - lastT > 150 || dir !== Math.sign(size) || d > Math.abs(size) * 1.5 + 6;
    size = dir * (fresh ? d : Math.abs(size) * .7 + d * .3); lastT = now; peak = fresh ? d : Math.max(peak, d);
    const y = __lenis.scroll, top = topOf(0), end = topOf(last), eat = () => { event.preventDefault(); return true; };
    if (busy && !(fresh && now - stepT > 320)) return eat();
    if (leaving === dir && !fresh) return false;
    leaving = 0;
    if (busy || (y > top - 2 && y < end + 2)) {
      if (now - stepT < 320 || (!fresh && (now - stepT < 750 || d < peak * .8))) return eat();   // the tail of the last push
      const j = at + dir; if (j < 0 || j > last) { leaving = dir; return false; }
      stepT = now; step(j); return eat();
    }
    const next = __lenis.targetScroll + deltaY;   // coming in fast from above or below: stop at the first burger met
    if (dir > 0 ? y < top && next >= top : y > end && next <= end) { stepT = now; step(dir > 0 ? 0 : last); return eat(); }
    return false;
  };
  if (matchMedia('(hover: hover) and (min-width: 900px)').matches) {
    const hx = gsap.quickTo('.bill__acts', 'x', { duration: 1.2, ease: 'power3.out' }), hy = gsap.quickTo('.bill__acts', 'y', { duration: 1.2, ease: 'power3.out' }), nx = gsap.quickTo(box, 'x', { duration: 1.6, ease: 'power3.out' });
    $('.bill__pin').addEventListener('pointermove', e => { const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; hx(x * 46); hy(y * 26); nx(x * -22); });
  }
})();
