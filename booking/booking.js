/* Kaïf booking form. Put <div data-kaif-booking></div> on the page (the content inside shows without JavaScript)
and load this script. data-api="https://..." points at the bookings API; leave it out on kaifphangan.com.
Fires bubbling DOM events on that box: kaif-booking:booked, kaif-booking:confirmed, kaif-booking:cancelled
(event.detail = { code, date, time, guests }), and kaif-booking:ready once the rules have loaded (detail = { dates }).
Never names, phones or emails.
Private links arrive as kaifphangan.com/#booking=TOKEN: after the #, so the token never reaches a server log. */
(() => {
  const box = document.querySelector('[data-kaif-booking]');
  if (!box) return;
  const API = (box.dataset.api || '').replace(/\/$/, '') + '/api/booking';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toMin = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  const clock = (t) => { const m = toMin(t); const h = Math.floor(m / 60) % 12 || 12; return `${h}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''}${m < 720 ? 'am' : 'pm'}`; };
  const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const longDate = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const plural = (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`;
  // Sunday bookings are for the roast (and can pre-order it); other days book a table. Same rule as src/preorder.js.
  const roastDay = (d) => !!d && new Date(`${d}T00:00:00Z`).getUTCDay() === 0;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

  async function call(path, body) {
    let r;
    try {
      r = await fetch(`${API}${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    } catch {
      throw Object.assign(new Error('Something went wrong. Check the connection and try again.'), { status: 0 });
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Bookings cannot be taken right now. Please try again later.'), { status: r.status, data });
    return data;
  }
  const fire = (name, b) => box.dispatchEvent(new CustomEvent(`kaif-booking:${name}`, { bubbles: true, detail: { code: b.code, date: b.date, time: b.time, guests: b.guests } }));

  const STEPS = ['Day', 'Guests', 'Time', 'Seating', 'Food', 'Details'];
  let cfg = null;
  let menu = null; // dishes guests can pre-order, with prices to show; the server prices the order itself
  // One booking in progress. auth is set when changing an existing booking. food: [{ id, choice, qty }]
  let st = { step: 0, date: null, guests: 2, time: null, area: null, day: null, auth: null, request_id: uid(), details: {}, food: [] };
  let msg = '';
  let msgTimes = [];

  // Pre-orders: the Food step shows only when they are on and the chosen time is before the cut-off.
  const baht = (n) => `฿${n.toLocaleString('en-GB')}`;
  const startMs = (d, t) => Date.parse(`${d}T${t}:00+07:00`);
  const foodOn = () => !st.auth && roastDay(st.date) && !!menu?.on && menu.items.length > 0 && (!st.time || Date.now() < startMs(st.date, st.time) - menu.cutoff_hours * 36e5);
  const until = (ms) => { const iso = new Date(ms + 7 * 36e5).toISOString(); return `${fmt(iso.slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(iso.slice(11, 16))}`; };
  const lineName = (l) => (l.choice ? `${l.name}, ${l.choice.toLowerCase()}` : l.name);

  function progress() {
    const shown = STEPS.map((s, i) => [s, i]).filter(([s]) => s !== 'Food' || foodOn());
    return `<ol class="kb-steps" aria-label="Step ${shown.findIndex(([, i]) => i === st.step) + 1} of ${shown.length}">${shown.map(([s, i]) => `<li class="${i < st.step ? 'is-done' : i === st.step ? 'is-now' : ''}"${i === st.step ? ' aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`;
  }
  function chips() {
    const c = [];
    if (st.step > 0 && st.date) c.push(['0', fmt(st.date, { weekday: 'short', day: 'numeric', month: 'short' })]);
    if (st.step > 1) c.push(['1', plural(st.guests)]);
    if (st.step > 2 && st.time) c.push(['2', clock(st.time)]);
    if (st.step > 3) c.push(['3', st.area || 'No preference']);
    if (st.step > 4 && st.food.length && foodOn()) c.push(['4', `Food ${baht(foodTotal())}`]);
    return c.length ? `<p class="kb-chips">${c.map(([s, t]) => `<button type="button" class="kb-chip" data-go="${s}" aria-label="Change: ${esc(t)}">${esc(t)}</button>`).join('')}</p>` : '';
  }
  const note = () => (msg ? `<p class="kb-msg" role="alert">${esc(msg)}</p>${msgTimes.length ? `<div class="kb-options">${msgTimes.map((t) => `<button type="button" class="kb-opt" data-time="${t}">${clock(t)}</button>`).join('')}</div>` : ''}` : '');
  const head = (text) => `<h4 class="kb-title" tabindex="-1">${esc(text)}</h4>`;

  function render(focus = true) {
    let html = '';
    if (st.view === 'manage') html = manageView();
    else if (st.view === 'find') html = findView();
    else if (st.view === 'sent') html = sentView();
    else if (st.view === 'food') html = foodEditView();
    else if (st.view === 'closed') html = `${head('Online booking is closed for now')}<p>Walk-ins welcome.</p>`;
    else html = progress() + chips() + [dayStep, guestsStep, timeStep, seatStep, foodStep, detailsStep][st.step]();
    box.innerHTML = `<div class="kb">${html}</div>`;
    if (focus) box.querySelector('.kb-title')?.focus({ preventScroll: true });
  }

  const dayStep = () => `${head(`Which ${cfg.dates.every(roastDay) ? 'Sunday' : 'day'}${st.auth ? ' would you like instead' : ''}?`)}${st.auth ? '' : '<p class="kb-hint">Takes a minute. Pay on the day.</p>'}${note()}
    <div class="kb-options kb-days">${cfg.dates.map((d) => `<button type="button" class="kb-opt kb-day${d === st.date ? ' is-on' : ''}" data-date="${d}"><span>${fmt(d, { weekday: 'short' })}</span><b>${fmt(d, { day: 'numeric' })}</b><span>${fmt(d, { month: 'short' })}</span></button>`).join('')}</div>
    ${st.auth ? '<p><button type="button" class="kb-link" data-back-manage>Keep my booking as it is</button></p>' : '<p><button type="button" class="kb-link" data-find>Cancel or change a booking</button></p>'}`;

  const guestsStep = () => `${head('How many guests?')}${note()}
    <div class="kb-options">${Array.from({ length: cfg.max_guests - cfg.min_guests + 1 }, (_, i) => i + cfg.min_guests).map((n) => `<button type="button" class="kb-opt${n === st.guests ? ' is-on' : ''}" data-guests="${n}">${n}</button>`).join('')}</div>
    <p class="kb-hint">${esc(cfg.big_group_message)}</p>${back()}`;

  function timeStep() {
    if (!st.day) return `${head('What time?')}<p class="kb-hint" aria-live="polite">Finding free tables…</p>${back()}`;
    const open = st.day.filter((x) => x.areas.length);
    if (!open.length) return `${head('What time?')}<p>That ${roastDay(st.date) ? 'Sunday' : 'day'} is fully booked online for ${plural(st.guests)}. Try another day.</p><p><button type="button" class="btn" data-go="0">Choose another day</button></p>${back()}`;
    return `${head('What time?')}<p class="kb-hint">${roastDay(st.date) ? 'Book early for the full choice: roasts run till they are gone. ' : ''}Last table at ${clock(st.day[st.day.length - 1].time)}.</p>${note()}<div class="kb-options">${st.day.map((x) => x.areas.length
      ? `<button type="button" class="kb-opt${x.time === st.time ? ' is-on' : ''}" data-time="${x.time}">${clock(x.time)}</button>`
      : `<button type="button" class="kb-opt" disabled aria-label="${clock(x.time)}, fully booked">${clock(x.time)}<small>Fully booked</small></button>`).join('')}</div>${back()}`;
  }

  function seatStep() {
    const areas = st.day?.find((x) => x.time === st.time)?.areas || [];
    return `${head('Where would you like to sit?')}${note()}<div class="kb-options kb-wide">${areas.map((a) => `<button type="button" class="kb-opt${st.area === a ? ' is-on' : ''}" data-area="${esc(a)}">${esc(a)}</button>`).join('')}
      <button type="button" class="kb-opt${st.area === null && st.seatChosen ? ' is-on' : ''}" data-area="">No preference</button></div>${back()}`;
  }

  // The food picker, for the Food step and for "Change your pre-order". Lines the guest already had keep their price.
  const itemOf = (id) => menu.items.find((i) => i.id === id);
  const sameLine = (a, id, choice) => a.id === id && (a.choice || null) === (choice || null);
  const priceOf = (id, choice) => (st.kept || []).find((l) => sameLine(l, id, choice))?.price ?? (choice ? itemOf(id).choices.find((c) => c.name === choice).price : itemOf(id).price);
  const foodTotal = () => st.food.reduce((n, l) => n + l.qty * priceOf(l.id, l.choice), 0);
  const partySize = () => (st.view === 'food' ? st.booking.guests : st.guests);
  const catCount = (cat) => st.food.filter((l) => (itemOf(l.id)?.category ?? st.kept?.find((k) => k.id === l.id)?.category) === cat).reduce((n, l) => n + l.qty, 0);
  const catMax = (cat) => (menu.limits?.[cat] > 0 ? menu.limits[cat] * partySize() : 0);
  function overLimit() {
    for (const cat of Object.keys(menu.limits || {})) {
      const max = catMax(cat); const n = catCount(cat);
      if (max && n > max && n > (st.kept || []).filter((l) => l.category === cat).reduce((a, l) => a + l.qty, 0)) return `${cat}: ${plural(partySize())} can have ${max} at most. Please remove ${n - max}.`;
    }
    return '';
  }

  function foodBody() {
    if (!menu?.items.length) return '<p>Roasts cannot be chosen ahead right now. You can order at the table.</p>';
    const dish = (i, choice, label, full) => {
      const qty = st.food.find((l) => sameLine(l, i.id, choice))?.qty || 0;
      const name = choice ? `${i.name}, ${choice.toLowerCase()}` : i.name;
      const at = `data-dish="${i.id}" data-choice="${esc(choice || '')}"`;
      const more = full || qty >= 20 ? ' disabled' : '';
      return `<div class="kb-dish"><span>${esc(label)} <small>${baht(priceOf(i.id, choice))}</small></span>${qty
        ? `<span class="kb-qty"><button type="button" class="kb-opt" ${at} data-step="-1" aria-label="Fewer ${esc(name)}">−</button><b aria-label="${qty} ${esc(name)}">${qty}</b><button type="button" class="kb-opt" ${at} data-step="1" aria-label="More ${esc(name)}"${more}>+</button></span>`
        : `<button type="button" class="kb-opt" ${at} data-step="1" aria-label="Add ${esc(name)}"${more}>Add</button>`}</div>`;
    };
    const cats = [...new Set(menu.items.map((i) => i.category))];
    return cats.map((cat) => {
      const max = catMax(cat); const full = max && catCount(cat) >= max;
      return `<h5 class="kb-cat">${esc(cat)}${max ? ` <small>${catCount(cat)} of ${max}</small>` : ''}</h5>${full ? `<p class="kb-hint">That is the most for your party: ${menu.limits[cat]} per guest.</p>` : ''}
        ${menu.items.filter((i) => i.category === cat).map((i) => (i.choices
          ? `<p class="kb-dish-head">${esc(i.name)}${i.description ? `, ${esc(i.description.toLowerCase())}` : ''}. Choose ${esc(i.choices.map((c) => c.name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1'))}:</p>${i.choices.map((c) => dish(i, c.name, c.name, full)).join('')}`
          : dish(i, null, i.name, full))).join('')}`;
    }).join('') + `<p class="kb-total">To pay on the day <b>${baht(foodTotal())}</b></p>`;
  }

  const foodStep = () => `${head('Choose your roasts')}<p>Optional. Choose now and the kitchen knows what is coming. You can still order more at the table.</p>${note()}${foodBody()}
    <p class="kb-row"><button type="button" class="btn" data-food-next>Next</button>${st.food.length ? '' : ' <button type="button" class="kb-link" data-go="5">Skip</button>'}</p>${back()}`;

  const foodEditView = () => `${head(st.booking.preorder ? 'Change your roasts' : 'Choose your roasts')}<p class="kb-hint">You can change it until ${until(st.booking.preorder_until)}.</p>${note()}${foodBody()}
    <p class="kb-row"><button type="button" class="btn" data-food-save>Save changes</button>${st.booking.preorder ? ' <button type="button" class="kb-link" data-food-remove>Remove my roasts</button>' : ''}</p>
    <p><button type="button" class="kb-link" data-back-manage>Keep it as it is</button></p>`;

  // A booking's pre-order, on the done and Your booking views.
  const foodLines = (p) => (p ? `<div class="kb-food"><p><b>Your roasts</b></p><ul>${p.lines.map((l) => `<li><span>${l.qty} x ${esc(lineName(l))}</span> <span>${baht(l.qty * l.price)}</span></li>`).join('')}</ul>
    <p class="kb-total">To pay on the day <b>${baht(p.total)}</b></p></div>` : '');

  function detailsStep() {
    if (st.auth) {
      return `${head('Save your changes')}${note()}<p>${esc(longDate(st.date))} at ${clock(st.time)}, ${plural(st.guests)}${st.area ? `, ${esc(st.area)}` : ''}.</p>
        <p><button type="button" class="btn" data-save-change>Save changes</button></p>${back()}`;
    }
    const d = st.details;
    const emailLabel = cfg.require_confirm ? 'Email, for your confirmation link' : 'Email (optional, for a confirmation)';
    return `${head('Your details')}${note()}${st.food.length && !foodOn() ? '<p class="kb-hint">Roasts cannot be chosen ahead for this time, so they are not included. You can order at the table.</p>' : ''}
    <form class="kb-form" novalidate>
      <label>Your name<input name="name" autocomplete="name" maxlength="80" required value="${esc(d.name)}"></label>
      <label>WhatsApp or phone number<input name="phone" type="tel" autocomplete="tel" maxlength="20" required value="${esc(d.phone)}"><small>From abroad, start with + and the country code.</small></label>
      <label>${emailLabel}<input name="email" type="email" autocomplete="email" maxlength="120"${cfg.require_confirm ? ' required' : ''} value="${esc(d.email)}"></label>
      <label>Anything we should know? (optional)<textarea name="note" maxlength="500" rows="3">${esc(d.note)}</textarea></label>
      <div class="kb-bot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <details class="kb-terms"><summary>Booking terms</summary><p>${esc(cfg.terms_text)}</p></details>
      <label class="kb-check"><input type="checkbox" name="terms" required${d.terms ? ' checked' : ''}> I agree to the booking terms</label>
      <p class="kb-hint">${esc(cfg.privacy_text)}</p>
      ${cfg.turnstile_site_key ? '<div class="kb-turnstile"></div>' : ''}
      <p><button class="btn" type="submit">Book the table</button></p>
    </form>${back()}`;
  }

  const back = () => `<p><button type="button" class="kb-link" data-go="${st.step === 5 && !foodOn() ? 3 : Math.max(0, st.step - 1)}">Back</button></p>`;

  function sentView() {
    const b = st.booking;
    return `${head(cfg.require_confirm ? 'Nearly there: check your email' : 'Your table is booked')}
      <p>${esc(b.name)}, ${plural(b.guests)}, ${esc(longDate(b.date))} at ${clock(b.time)}.</p>
      ${foodLines(b.preorder)}${b.preorder && b.can_preorder ? `<p class="kb-hint">Nothing to pay now. You pay on the day. To change your roasts, use the link in your email until ${until(b.preorder_until)}.</p>` : ''}
      ${cfg.require_confirm ? `<p>We have sent a link to ${esc(st.details.email)}. Your booking counts once you open it and confirm. We hold your table for ${Math.round(cfg.pending_min / 6) / 10} hours until then.</p><p class="kb-hint">No email after a few minutes? Look in your spam or promotions folder, or email us at <a href="mailto:amazingphangan.kaif@gmail.com">amazingphangan.kaif@gmail.com</a>.</p>` : st.details.email ? `<p>A confirmation is on its way to ${esc(st.details.email)}.</p>` : ''}
      <p class="kb-code">Booking code <b>${esc(b.code)}</b></p>
      <p class="kb-hint">Keep this code. With your email address it lets you change or cancel.</p>
      <p><button type="button" class="kb-link" data-new>Book another table</button></p>`;
  }

  const STATUS_LINE = {
    pending: 'Please confirm your booking using the link in your email.',
    expired: 'This booking was not confirmed in time, so the table has gone back. Please book again.',
    cancelled: 'Your booking is cancelled.',
    seated: 'Enjoy your roast.', done: 'Thanks for coming.', no_show: 'This booking has passed.',
  };
  function manageView() {
    const b = st.booking;
    const live = ['pending', 'confirmed'].includes(b.status);
    const line = st.justConfirmed ? 'Thanks, your booking is confirmed.' : b.status === 'confirmed' ? (b.confirmed ? 'Your booking is confirmed. See you soon.' : 'Your table is booked.') : STATUS_LINE[b.status];
    let acts = '';
    if (st.askCancel) {
      acts = `<p><b>Cancel this booking?</b></p><p class="kb-row"><button type="button" class="btn" data-cancel-no>Keep my booking</button> <button type="button" class="kb-link" data-cancel-yes>Yes, cancel it</button></p>`;
    } else if (live) {
      // Change and cancel stay small and below the details: the guest came here to confirm, not to change anything.
      acts = `${b.can_change || b.can_cancel ? `<p class="kb-hint kb-manage">Plans changed? ${b.can_change ? '<button type="button" class="kb-link" data-change>Change the booking</button>' : ''}${b.can_change && b.can_cancel ? ' or ' : ''}${b.can_cancel ? `<button type="button" class="kb-link" data-cancel>${b.can_change ? 'cancel it' : 'Cancel the booking'}</button>` : ''}.</p>` : ''}
        ${!b.can_cancel && !b.started ? '<p class="kb-hint">It is too near the booking time to change or cancel online. Please email us.</p>' : ''}
        ${b.started ? '<p class="kb-hint">This booking has started.</p>' : ''}`;
    } else {
      acts = '<p><button type="button" class="btn" data-new>Book a table</button></p>';
    }
    const booked = b.status === 'confirmed' && (b.confirmed || st.justConfirmed);
    const title = b.status === 'cancelled' ? 'Booking cancelled' : booked ? (st.justConfirmed ? 'You are booked' : 'Your table is booked') : 'Your booking';
    return `${booked ? '<span class="kb-tick" aria-hidden="true"></span>' : ''}${head(title)}${note()}
      ${line && !booked ? `<p class="kb-status">${esc(line)}</p>` : booked ? `<p class="kb-status">${st.justConfirmed ? 'Thanks for confirming. ' : ''}See you on ${esc(longDate(b.date).replace(/ \d{4}$/, ''))}.</p>` : ''}
      <dl class="kb-dl"><div><dt>Name</dt><dd>${esc(b.name)}</dd></div><div><dt>Day</dt><dd>${esc(longDate(b.date))}</dd></div><div><dt>Time</dt><dd>${clock(b.time)}</dd></div><div><dt>Guests</dt><dd>${b.guests}</dd></div>${b.area ? `<div><dt>Seating</dt><dd>${esc(b.area)}</dd></div>` : ''}<div><dt>Booking code</dt><dd class="kb-codev">${esc(b.code)}</dd></div></dl>
      ${b.status === 'cancelled' ? '' : foodLines(b.preorder)}
      ${b.can_preorder && !st.askCancel && menu?.items.length ? `<p><button type="button" class="kb-link" data-food-edit>${b.preorder ? 'Change your roasts' : 'Choose your roasts'}</button> <span class="kb-hint">until ${until(b.preorder_until)}</span></p>` : ''}
      ${acts}`;
  }

  const findView = () => `${head('Cancel or change a booking')}${note()}
    <form class="kb-form kb-find" novalidate>
      <label>Booking code<input name="code" autocomplete="off" autocapitalize="characters" maxlength="10" required></label>
      <label>The email address you booked with<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
      <p><button class="btn" type="submit">Find my booking</button></p>
    </form><p><button type="button" class="kb-link" data-new>Back to booking</button></p>`;

  // Turnstile, only when a site key is set on the server.
  function mountTurnstile() {
    const el = box.querySelector('.kb-turnstile');
    if (!el || !cfg.turnstile_site_key) return;
    st.turnstile = null; // a token works once, so a refused booking needs a fresh one
    // The check sits in Cloudflare's own frame, so only its theme and size can be set. interaction-only keeps it hidden
    // unless Cloudflare needs the guest to tap it; most guests never see it.
    const go = () => window.turnstile.render(el, { sitekey: cfg.turnstile_site_key, theme: 'light', size: 'flexible', appearance: 'interaction-only', language: 'en',
      callback: (t) => { st.turnstile = t; }, 'expired-callback': () => { st.turnstile = null; } });
    if (window.turnstile) return go();
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = go;
    document.head.append(s);
  }

  async function loadDay() {
    st.day = null; render(false);
    try {
      st.day = (await call('/times', { date: st.date, guests: st.guests, ...st.auth })).times;
    } catch (e) { msg = e.message; st.step = 1; }
    render();
  }

  function go(step) {
    msg = ''; msgTimes = [];
    st.step = step;
    if (step === 2) return loadDay();
    render();
    if (step === 5) mountTurnstile();
  }

  async function saveFood(t, want, done) {
    t.disabled = true;
    try {
      const { booking } = await call('/preorder', { ...st.auth, preorder: want });
      showBooking(booking); msg = done; render();
    } catch (err) { msg = err.message; render(); }
  }

  function showBooking(b, extra = {}) {
    Object.assign(st, { view: 'manage', booking: b, askCancel: false, justConfirmed: false }, extra);
    msg = ''; render();
  }

  box.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if ('go' in d) return go(+d.go);
    if (d.date) { st.date = d.date; return go(1); }
    if (d.guests) { st.guests = +d.guests; st.time = null; return go(2); }
    if (d.time) { st.time = d.time; if (!st.day) return; msg = ''; msgTimes = []; st.seatChosen = false; return go(3); }
    if ('area' in d) { st.area = d.area || null; st.seatChosen = true; return go(foodOn() ? 4 : 5); }
    if (d.dish) {
      const id = +d.dish; const choice = d.choice || null; const step = +d.step;
      const line = st.food.find((l) => sameLine(l, id, choice));
      if (line) line.qty += step; else st.food.push({ id, choice, qty: 1 });
      st.food = st.food.filter((l) => l.qty > 0);
      msg = ''; render(false);
      // Keep the focus on the same dish after the redraw.
      const sel = `[data-dish="${id}"][data-choice="${CSS.escape(d.choice || '')}"]`;
      (box.querySelector(`${sel}[data-step="${step}"]:not([disabled])`) || box.querySelector(sel))?.focus();
      return;
    }
    if ('foodNext' in d) { msg = overLimit(); return msg ? render() : go(5); }
    if ('foodEdit' in d) { st.view = 'food'; st.kept = st.booking.preorder?.lines || []; st.food = st.kept.map(({ id, choice, qty }) => ({ id, choice, qty })); msg = ''; return render(); }
    if ('foodSave' in d) { msg = overLimit(); if (msg) return render(); return saveFood(t, st.food, st.food.length ? 'Saved. Your roasts are up to date.' : 'Your roasts are removed.'); }
    if ('foodRemove' in d) return saveFood(t, [], 'Your roasts are removed.');
    if ('find' in d) { st.view = 'find'; msg = ''; return render(); }
    if ('new' in d) { st = { step: 0, date: null, guests: 2, time: null, area: null, day: null, auth: null, request_id: uid(), details: {}, food: [] }; msg = ''; return start(); }
    if ('backManage' in d) return showBooking(st.booking);
    if ('change' in d) { Object.assign(st, { view: null, date: st.booking.date, guests: st.booking.guests, time: null, area: null }); return go(0); }
    if ('cancel' in d) { st.askCancel = true; return render(); }
    if ('cancelNo' in d) { st.askCancel = false; return render(); }
    if ('cancelYes' in d) {
      t.disabled = true;
      try { const { booking } = await call('/cancel', st.auth); fire('cancelled', booking); showBooking(booking); } catch (err) { msg = err.message; st.askCancel = false; render(); }
      return;
    }
    if ('saveChange' in d) {
      t.disabled = true;
      try {
        const { booking } = await call('/change', { ...st.auth, date: st.date, time: st.time, guests: st.guests, area: st.area || 'any' });
        showBooking(booking); msg = 'Saved. Your booking is up to date.'; render();
      } catch (err) { msg = err.message; msgTimes = []; render(); t.disabled = false; }
    }
  });

  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('[type="submit"]');
    if (f.classList.contains('kb-find')) {
      try {
        const auth = { code: f.code.value.trim().toUpperCase(), email: f.email.value.trim() };
        const { booking } = await call('/find', auth);
        st.auth = auth; showBooking(booking);
      } catch (err) { msg = err.message; render(); }
      return;
    }
    st.details = { name: f.name.value, phone: f.phone.value, email: f.email.value, note: f.note.value, terms: f.terms.checked };
    btn.disabled = true; btn.textContent = 'Booking…';
    // The hidden security check usually finishes in a second or two; wait for it rather than send a booking it will refuse.
    for (let i = 0; cfg.turnstile_site_key && !st.turnstile && i < 40; i++) await new Promise((r) => setTimeout(r, 200));
    if (cfg.turnstile_site_key && !st.turnstile) { btn.disabled = false; btn.textContent = 'Book the table'; msg = 'Please finish the security check above the button, then press Book the table again.'; render(); mountTurnstile(); return; }
    try {
      const { booking } = await call('', { date: st.date, time: st.time, guests: st.guests, area: st.area || 'any', ...st.details, website: f.website.value, request_id: st.request_id, turnstile: st.turnstile, preorder: foodOn() ? st.food : [] });
      st.booking = booking; st.view = 'sent'; msg = '';
      render(); fire('booked', booking);
    } catch (err) {
      msg = err.message; msgTimes = err.data?.times || [];
      // Pre-orders closed meanwhile: the food is dropped and the guest can book. A dish went off the list: back to Food.
      if (err.data?.food === 'closed') st.food = [];
      if (err.data?.food === 'check') {
        menu = await call('/menu').catch(() => menu);
        st.food = st.food.filter((l) => menu.items.some((i) => i.id === l.id));
        st.step = 4; return render();
      }
      if (err.status === 409 && msgTimes.length) { st.step = 2; st.day = null; await loadDay(); msg = err.message; msgTimes = err.data.times; render(); return; }
      render(); mountTurnstile();
    }
  });

  /* Opened from an email, the box sits far down a page that is still loading: photos and fonts above it change the
  page's height for a few seconds, so one early jump lands somewhere else (it ended at the bottom). Keep the card in
  view until the page settles, and stop the moment the guest scrolls or taps. */
  function pinToBox() {
    const card = box.closest('.book-card') || box;
    const go = () => card.scrollIntoView({ block: 'start' });
    let stop = false;
    const quit = () => { stop = true; ro.disconnect(); ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((e) => removeEventListener(e, quit)); };
    const ro = new ResizeObserver(() => { if (!stop) go(); });
    ro.observe(document.documentElement); ro.observe(box);
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((e) => addEventListener(e, quit, { passive: true }));
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    go();
    addEventListener('load', () => { if (!stop) go(); setTimeout(quit, 1500); }, { once: true });
    setTimeout(quit, 8000); // never longer than this, even on a slow connection
  }

  async function start() {
    const m = location.hash.match(/^#booking=([\w-]{20,})$/);
    if (m) {
      // Opened from an email link. Confirming happens here, in the page, never by just loading the link,
      // so a mail program that checks links cannot confirm a booking.
      history.replaceState(null, '', `${location.pathname}${location.search}#book`);
      st.auth = { token: m[1] };
      pinToBox();
    }
    try {
      [cfg, menu] = await Promise.all([call('/config'), call('/menu').catch(() => null)]);
      // Online bookings switched off (staff page, Rules): the page hides its booking parts. A guest's own link still works.
      if (cfg.open === false && !st.auth) { document.documentElement.classList.add('booking-off'); return; }
      box.dispatchEvent(new CustomEvent('kaif-booking:ready', { bubbles: true, detail: { dates: cfg.dates } }));
      if (st.auth) {
        const r = await call('/confirm', st.auth);
        showBooking(r.booking, { justConfirmed: !!r.just_confirmed });
        if (r.just_confirmed) fire('confirmed', r.booking);
        return;
      }
      st.view = cfg.dates.length ? null : 'closed';
      render(false);
    } catch (err) {
      // Replaces the "needs JavaScript" line too, and offers a fresh start.
      box.innerHTML = `<div class="kb"><p class="kb-msg" role="alert">${esc(err.status === 404 ? 'No booking has this link. Check the link in your email.' : err.message)}</p><p><button type="button" class="btn" data-new>Book a table</button></p></div>`;
    }
  }
  // A booking link opened while the page is already open (same tab) only changes the #.
  addEventListener('hashchange', () => { if (/^#booking=/.test(location.hash)) start(); });
  start();
})();
