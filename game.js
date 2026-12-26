/* game.js: ties the rules, the drawing and the sound to your thumb, and runs the screens. */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id), Sim = root.Sim, Sound = root.Sound;
  const store = { get(k, d) { try { const v = localStorage.getItem('stationery-front-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('stationery-front-' + k, JSON.stringify(v)); } catch (e) { /* private window: fine without */ } } };
  const metres = cm => (cm / 100).toFixed(2) + ' m';
  const NAMES = { recruits: 'soldiers', rapid: 'Rapid fire', rounds: 'Heavy rounds', bazooka: 'Bazooka', eraser: 'Eraser wall', guns: 'Guns up' };
  const SHORT = { recruits: n => '+' + n, rapid: () => 'Rapid', rounds: () => 'Heavy', bazooka: () => 'Bazooka', eraser: () => 'Eraser' };
  const ENDS = { pin: 'Overrun by push pins', tack: 'Overrun by drawing pins', clip: 'Flattened by a bulldog clip', stapler: 'Stapled', parcel: 'Flattened by an unopened parcel', note: 'Lost to a sticky note' };

  let view, s, mode = 'menu', prev = 0, pain = 0, slowmo = 1, best = store.get('best', 0), told = store.get('told', {}), calm = false;

  // ------------------------------------------------------------------ steering
  let grab = null, keys = 0;
  const perPixel = () => 12.3 / innerWidth * (innerWidth < innerHeight ? 1.25 : 0.9);
  function down(e) { if (mode !== 'play' || e.target.closest('button')) return; if (e.pointerType !== 'mouse') { grab = { id: e.pointerId, x: e.clientX }; } else aim(e); }
  function move(e) {
    if (mode !== 'play') return;
    if (e.pointerType === 'mouse') return aim(e);
    if (!grab || grab.id !== e.pointerId) return;
    s.tx = Math.max(-Sim.EDGE, Math.min(Sim.EDGE, s.tx + (e.clientX - grab.x) * perPixel())); grab.x = e.clientX;
  }
  function aim(e) { const o = view.project(0, 0, 0).x, u = view.project(1, 0, 0).x - o; s.tx = Math.max(-Sim.EDGE, Math.min(Sim.EDGE, (e.clientX - o) / (u || 1))); }
  function up(e) { if (grab && grab.id === e.pointerId) grab = null; }

  // ------------------------------------------------------------------ screens
  function show(m) {
    mode = m; document.body.dataset.mode = m;
    Sound.march(m === 'play');
  }
  function begin() {
    Sound.wake(); s = Sim.create(); view.clear(); slowmo = 1; pain = 0; grab = null; view.setBest(best, metres(best)); shown = {}; $('kit').textContent = ''; $('toast').textContent = ''; say(''); show('play');
  }
  function demo() {                                // the start screen plays itself, a little way into a good run
    s = Sim.create(4); s.wave = 6; s.dist = 212; s.nextWave = 213; Sim.recruit(s, 17); s.rapid = 2; s.rounds = 1; s.bazooka = 1;
    for (let i = 0; i < 160; i++) { pilot(); Sim.step(s, 1 / 40); }
  }
  let pilotT = 0;
  function pilot() {
    if (s.t < pilotT) return; pilotT = s.t + 0.5;
    const near = [-99, -99]; for (const f of s.foes) { const l = Sim.laneOf(f.x); if (f.z < 1) near[l] = Math.max(near[l], f.z); }
    const g = s.gates.filter(g => !g.used).sort((a, b) => b.val - a.val)[0], p = s.parcels.find(p => p.z > -46 && p.z < -4), w = near[0] > near[1] ? 0 : 1;
    let l = Sim.laneOf(s.x); if (s.boss && s.boss.mode === 'aim') l = 1 - s.boss.lane; else if (g) l = g.lane; else if (near[w] > -24) l = w; else if (p) l = p.lane; else if (near[w] > -90) l = w;
    s.tx = Sim.laneX(l);
  }
  function finish() {
    const d = s.dist, record = d > best && d > 30; if (record) { best = d; store.set('best', Math.round(d)); }
    $('end-title').textContent = ENDS[s.endedBy] || 'Overrun';
    $('end-dist').textContent = metres(d);
    $('end-best').textContent = record ? 'Your furthest yet' : 'Your best is ' + metres(best);
    $('end-kills').textContent = s.kills.toLocaleString('en-GB'); $('end-open').textContent = s.opened; $('end-peak').textContent = s.peak;
    show('over'); chart();
  }
  function pause(v) { if (v && mode === 'play') { show('paused'); Sound.sleep(); } else if (!v && mode === 'paused') { Sound.wake(); show('play'); prev = 0; } }
  function mute() { Sound.on = !Sound.on; store.set('sound', Sound.on); $('mute').setAttribute('aria-pressed', String(!Sound.on)); $('mute').setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); }

  async function share(e) {
    const b = e.currentTarget, url = location.href.split('#')[0], text = mode === 'over' ? `I marched ${metres(s.dist)} in Stationery Front. How far can you get?` : 'Stationery Front: toy soldiers v. the desk drawer.';
    try {
      if (navigator.share) await navigator.share({ title: 'Stationery Front', text, url });
      else { await navigator.clipboard.writeText(text + ' ' + url); const was = b.textContent; b.textContent = 'Link copied'; setTimeout(() => { b.textContent = was; }, 1800); }
    } catch (x) { /* changed their mind */ }
  }

  // Squad size along the ruler, so you can see where it went wrong.
  function chart() {
    const el = $('chart'), W = el.clientWidth || 320, H = 132, L = s.log.concat([[s.dist, 0]]), far = Math.max(60, s.dist), top = Math.max(8, s.peak), base = H - 30, X = d => 6 + d / far * (W - 12), Y = n => base - n / top * (base - 34);
    let worst = 0, wi = 0; for (let i = 0; i < L.length; i++) { let j = i; while (j > 0 && L[i][0] - L[j - 1][0] < 45) j--; const drop = L[j][1] - L[i][1]; if (drop > worst) { worst = drop; wi = i; } }
    const step = far > 2600 ? 500 : far > 1200 ? 200 : far > 500 ? 100 : 50; let t = '';
    for (let d = 0; d <= far; d += step / 10) t += `<path d="M${X(d).toFixed(1)} ${base}v${d % step ? (Math.round(d / step * 10) % 5 ? 4 : 7) : 11}"/>`;
    let n = ''; for (let d = step; X(d) < W - 26; d += step) n += `<text x="${X(d).toFixed(1)}" y="${H - 6}">${d / 100}</text>`;
    const line = L.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L'), pk = L.reduce((a, p) => p[1] > a[1] ? p : a, [0, 0]);
    const boss = s.marks.filter(m => m.k === 'boss').map((m, i) => `<g class="boss"><path d="M${X(m.d).toFixed(1)} ${base}V${i ? 24 : 17}"/>${i ? '' : `<text x="${Math.max(34, X(m.d)).toFixed(1)}" y="12">stapler</text>`}</g>`).join('');
    const loot = s.marks.filter(m => m.k !== 'boss').map(m => `<circle cx="${X(m.d).toFixed(1)}" cy="${base - 5}" r="3.2"/>`).join('');
    const px = Math.min(W - 60, Math.max(60, X(pk[0]))), wx = Math.min(W - 44, Math.max(52, X(L[wi][0]) - 6));
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Squad size along the ruler: peaked at ${s.peak}, biggest loss ${worst}"><rect class="rule" x="0" y="${base}" width="${W}" height="${H - base}"/><g class="ticks">${t}</g><g class="nums">${n}<text x="${W - 12}" y="${H - 6}">m</text></g>${boss}<path class="area" d="M${X(0)} ${base}L${line}V${base}Z"/><path class="line" d="M${line}"/><g class="loot">${loot}</g><text class="peak" x="${px.toFixed(1)}" y="${Math.max(12, Y(pk[1]) - 5).toFixed(1)}">${s.peak} at your peak</text>${worst > 3 && Math.abs(wx - px) > 70 ? `<text class="worst" x="${wx.toFixed(1)}" y="${Math.min(base - 14, Y(L[wi][1]) - 14).toFixed(1)}">lost ${worst} here</text>` : ''}</svg>`;
  }

  // ------------------------------------------------------------------ words on screen
  function toast(text, tone) { const d = document.createElement('div'); d.className = 'tape ' + (tone || ''); d.textContent = text; $('toast').append(d); while ($('toast').childElementCount > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 1300); }
  let sayT = 0; function say(text) { $('hint').textContent = text; $('hint').hidden = !text; clearTimeout(sayT); if (text) sayT = setTimeout(() => say(''), 4600); }
  function hint(k, text) { if (told[k]) return; told[k] = 1; store.set('told', told); say(text); }

  let shown = {};
  function kit() {                                 // what you're carrying
    for (const k of ['rapid', 'rounds', 'bazooka', 'eraser']) if (shown[k] !== s[k]) {
      shown[k] = s[k]; let el = $('kit-' + k);
      if (!el && s[k]) { el = document.createElement('div'); el.id = 'kit-' + k; el.className = 'badge ' + k; const c = document.createElement('canvas'); c.width = c.height = 80; const g = c.getContext('2d'); g.scale(0.8, 0.8); g.fillStyle = '#fffdf4'; root.Toys.icon[k](g); el.title = NAMES[k]; el.append(c, document.createElement('b')); $('kit').append(el); }
      if (el) { el.hidden = !s[k]; el.lastChild.textContent = s[k]; el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); }
    }
  }

  const tags = [];
  function tagAt(i, x, y, z, text, cls) {
    let t = tags[i]; if (!t) { t = tags[i] = document.createElement('div'); $('tags').append(t); }
    const p = view.project(x, y, z); if (t.textContent !== text) t.textContent = text; if (t.className !== cls) t.className = cls;
    t.style.transform = `translate(-50%,-100%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; t.hidden = false;
  }
  function words() {
    let n = 0;
    if (s.men.length && !s.gates.some(g => !g.used && g.z > -11)) tagAt(n++, s.x, 2.0, Math.min(-1.2, -Sim.wallZ(s) + 0.6), String(Sim.strength(s)), 'tape count');
    for (const p of s.parcels) if (p.z > -45 && p.z < 3) tagAt(n++, p.x, 2.6, p.z - 0.6, SHORT[p.kind](p.amount), 'tape tag ' + p.kind);
    for (const f of s.foes) if (f.type === 'clip' && f.z > -45 && f.z < 2 && n < 12) tagAt(n++, f.x, 2.7, f.z, String(Math.ceil(f.hp)), 'tape tag foe');
    for (let i = n; i < tags.length; i++) tags[i].hidden = true;
    $('dist').textContent = metres(s.dist);
    const B = s.boss, bar = $('boss'); bar.hidden = !B || B.mode === 'dead' || B.mode === 'leave'; if (B) $('boss-fill').style.width = (100 * B.hp / B.max).toFixed(1) + '%';
    kit();
  }

  function react(ev) {
    for (const e of ev) {
      Sound.play(e);
      if (mode !== 'play') continue;
      if (e.k === 'open') toast(e.kind === 'recruits' ? (e.n ? '+' + e.n + ' soldiers' : 'Squad full') : NAMES[e.kind], e.kind);
      else if (e.k === 'gate') toast(e.kind === 'guns' ? 'Guns up' : e.n < 0 ? '\u2212' + -e.n + ' soldiers' : e.n ? '+' + e.n + ' soldiers' : 'Squad full', e.n < 0 ? 'red' : 'recruits');
      else if (e.k === 'manDown') { pain = Math.min(1, pain + 0.4); if (navigator.vibrate) try { navigator.vibrate(18); } catch (x) { /* not allowed here */ } }
      else if (e.k === 'wave') { if (e.n === 1) hint('parcel', 'Shoot the parcel down to 0 to open it, or stop the pins. Your call.'); if (e.n === 2) hint('note', 'Shots go through sticky notes and raise the number. Then walk through it.'); if (e.n === 3) hint('pick', 'Two parcels, one behind the other. Take one, or be quick and take both.'); }
      else if (e.k === 'bossIn') { toast('Stapler!', 'red'); }
      else if (e.k === 'aim') hint('aim', 'Red ink: staples are coming down that lane. Move!');
      else if (e.k === 'bossDie') toast('Stapler jammed', 'recruits');
      else if (e.k === 'bossEmpty') toast('Out of staples');
      else if (e.k === 'promote') hint('rank', 'The ruler is full, so recruits now turn soldiers bronze. A bronze one counts as two.');
      else if (e.k === 'over') { slowmo = 0.3; setTimeout(finish, 1500); }
    }
  }

  // ------------------------------------------------------------------ the loop
  function tick(dt) {                              // dt in seconds
    if (mode === 'paused') return;
    if (mode === 'menu') { pilot(); if (s.over) demo(); }
    if (keys && mode === 'play') s.tx = Math.max(-Sim.EDGE, Math.min(Sim.EDGE, s.tx + keys * 19 * dt));
    if (mode !== 'over') {
      const n = dt > 0.026 ? 2 : 1, h = dt * slowmo / n;
      for (let i = 0; i < n; i++) { Sim.step(s, h); view.handle(s.ev); react(s.ev); }
    }
    const c = mode === 'menu' ? 1 : 0; view.cine += (c - view.cine) * Math.min(1, dt * 3.2);
    pain = Math.max(0, pain - dt * 1.7); $('hurt').style.opacity = (calm ? pain * 0.5 : pain).toFixed(2);   // swells and fades, never strobes
    if (mode === 'play') { let near = 0; for (const f of s.foes) if (f.z > -20 && f.z < 1) near++; Sound.heat(Math.min(1, near / 14 + (s.boss ? 0.6 : 0))); Sound.tickDrums(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (root.__held) return;                       // tests step the clock themselves
    const ms = prev ? now - prev : 16; prev = now; const dt = Math.min(0.05, ms / 1000);
    tick(dt); if (mode !== 'paused') { view.draw(s, mode === 'over' ? dt : dt * slowmo); if (mode === 'play') words(); view.pace(ms); }
  }

  function start() {
    view = root.View.create($('view'));
    const fit = () => view.resize(innerWidth, innerHeight, devicePixelRatio || 1); fit(); addEventListener('resize', fit);
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches; view.calm = calm;
    Sound.on = store.get('sound', true); if (!Sound.on) { $('mute').setAttribute('aria-pressed', 'true'); $('mute').setAttribute('aria-label', 'Turn sound on'); }
    if (best > 0) $('start-best').textContent = 'Your best: ' + metres(best);
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') keys = -1; else if (k === 'arrowright' || k === 'd') keys = 1; else if (k === 'm') mute(); else if (k === 'p' || k === 'escape') pause(mode === 'play'); else if ((k === ' ' || k === 'enter') && (mode === 'menu' || mode === 'over') && e.target.tagName !== 'BUTTON') begin(); else return; e.preventDefault(); });
    addEventListener('keyup', e => { const k = e.key.toLowerCase(); if ((keys < 0 && (k === 'arrowleft' || k === 'a')) || (keys > 0 && (k === 'arrowright' || k === 'd'))) { keys = 0; if (s) s.tx = s.x; } });
    $('go').onclick = $('again').onclick = begin; $('pause').onclick = () => { Sound.play({ k: 'ui' }); pause(mode === 'play'); }; $('resume').onclick = () => pause(false); $('mute').onclick = () => { Sound.wake(); mute(); Sound.play({ k: 'ui' }); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); prev = 0; } }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => { if (mode === 'over') chart(); });
    $('restart').onclick = begin;
    document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
    document.querySelectorAll('.share').forEach(b => { b.onclick = share; });
    demo(); show('menu');
    document.body.classList.add('ready'); requestAnimationFrame(frame);
    root.game = { get s() { return s; }, get mode() { return mode; }, view, tick, begin, finish, step(dt, blind) { tick(dt); view.draw(s, dt, blind); if (mode === 'play' && !blind) words(); } };
  }

  // The lettering is drawn into textures, so wait for the fonts, but not for long.
  const fonts = ['162px "Saira Stencil One"', '196px "Permanent Marker"', '700 62px "Barlow Condensed"'].map(f => document.fonts ? document.fonts.load(f, '0123456789+') : 0);
  Promise.race([Promise.allSettled(fonts), new Promise(r => setTimeout(r, 2500))]).then(() => {
    try { start(); } catch (e) {
      console.error(e);
      $('loading').textContent = root.THREE ? 'This needs 3D graphics (WebGL), which this browser has switched off.' : 'The 3D library did not download. Check your connection and reload.';
    }
  });
})(self);
