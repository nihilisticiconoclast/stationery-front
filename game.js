/* game.js: ties the rules, the drawing and the sound to your thumb, and runs the screens. */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id), Sim = root.Sim, Perks = root.Perks, Sound = root.Sound;
  // A look at a desk, or straight at its boss, without earning it: ?desk=3 or ?boss=4 on the end of the address. Nothing is saved.
  const ask = new URLSearchParams(location.search), door = +ask.get('boss'), peek = [door, +ask.get('desk')].find(d => d > 0 && Perks.DESKS[d]) || 0;
  const store = { get(k, d) { try { const v = localStorage.getItem('stationery-front-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { if (!peek || k === 'sound') try { localStorage.setItem('stationery-front-' + k, JSON.stringify(v)); } catch (e) { /* private window: fine without */ } } };
  const metres = cm => (cm / 100).toFixed(2) + ' m';
  const NAMES = { recruits: 'soldiers', rapid: 'Rapid fire', rounds: 'Heavy rounds', bazooka: 'Bazooka', eraser: 'Eraser wall', brass: 'brass', guns: 'Guns up' };
  const SHORT = { recruits: n => '+' + n, rapid: () => 'Rapid', rounds: () => 'Heavy', bazooka: () => 'Bazooka', eraser: () => 'Eraser', brass: n => 'Brass ' + n };
  const ENDS = { pin: 'Overrun by push pins', tack: 'Overrun by drawing pins', clip: 'Flattened by a bulldog clip', stapler: 'Stapled', parcel: 'Flattened by an unopened parcel', note: 'Lost to a sticky note', quit: 'Called it a day', shredder: 'Shredded', ball: 'Flattened by a ball of paper', typewriter: 'Typed over', dot: 'Full stop', golf: 'Hit by a golf ball', cat: 'Swatted', wool: 'Rolled flat by a ball of wool' };
  // The boss of each desk: what it's called, what to do about it, and what to say as it goes
  const BOSS = {
    stapler: { name: 'Stapler' },
    shredder: { name: 'Shredder', how: 'It can only be hurt through an open mouth. Shoot it, then move before it fires.', jam: ['Jammed!', 'Jammed again!'], back: 'coughed up', won: 'Shredder jammed' },
    typewriter: { name: 'Typewriter', how: 'It taps out a word, then types it on the rulers. Dodge the letters, then shoot the bell.', jam: ['Keys jammed!', 'Tangled again!'], back: 'shaken loose', won: 'The end' },
    cat: { name: 'The boss', how: 'You can\u2019t hurt him, but push that mug over and he won\u2019t be able to resist. Mind his paws.', jam: ['He couldn\u2019t resist', 'Or that one'], back: 'climbed back up', won: 'He\u2019s had enough' },
  };

  let view, s, mode = 'menu', prev = 0, pain = 0, slowmo = 1, told = store.get('told', {}), calm = false;
  let career = Perks.tidy(store.get('career', null)), came = 'menu';       // what you keep between runs, and where you opened the perks from
  { const old = store.get('best', 0); if (old > (career.best[0] || 0)) career.best[0] = old; }                  // records from before there were desks were set on the endless one
  const bestOn = d => career.best[d] || 0, keep = () => store.set('career', career), lookOf = d => Math.max(0, d - 1);
  if (peek) Perks.visit(career, peek, door === peek);
  let looking = career.at;                         // the desk showing on the start screen, which may still be locked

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
    Sound.march(m === 'play'); if (m !== 'play') { Sound.drone('motor', 0); Sound.drone('purr', 0); }
  }
  function begin() {
    Sound.wake(); s = Sim.create(undefined, career, career.at, Perks.place(career, career.at)); setLook(career.at); view.clear(); slowmo = 1; pain = 0; grab = null; view.setBest(career.wins[career.at] || bestOn(career.at) >= s.len ? 0 : bestOn(career.at), metres(bestOn(career.at))); shown = {}; $('kit').textContent = $('field').textContent = ''; offered = null; $('offer').hidden = true; $('purse').hidden = false; $('back-pay').textContent = ''; $('toast').textContent = ''; say(''); show('play'); [...new Set(s.picked)].forEach(carry); if (s.backup) toast('+' + s.backup + ' reinforcements', 'recruits');
  }
  function demo() {                                // the start screen plays itself, a little way into a good run
    s = Sim.create(4); s.wave = 6; s.dist = 212; s.nextWave = 213; Sim.recruit(s, 17); s.banked = true; s.rapid = 2; s.rounds = 1; s.bazooka = 1;
    for (let i = 0; i < 160; i++) { pilot(); Sim.step(s, 1 / 40); }
  }
  function setLook(d) {                             // each desk has its own top, rulers, light and clutter
    view.dress(lookOf(d)); document.body.dataset.desk = Math.max(1, d); const h = root.Toys.LOOKS[lookOf(d)].haze;
    document.documentElement.style.setProperty('--haze', h); document.querySelector('meta[name=theme-color]').content = h;
  }
  const ORDER = [...Perks.DESKS.keys()].slice(1).concat(0), deskName = d => Perks.DESKS[d] + (d && career.grade ? ' \u00b7 ' + Perks.GRADES[career.grade] : ''), low = d => Perks.DESKS[d].toLowerCase(), men = n => n + ' soldier' + (n === 1 ? '' : 's');
  // Where the next march along a desk would begin, and with how many
  function start0(d) { const p = Perks.place(career, d), t = Sim.create(1, career, d, p); return { at: p ? p.at : 0, men: Sim.strength(t), extra: t.backup, kit: !!(p && p.kit) }; }
  function pick(by) {                              // the desk chooser on the start screen
    if (by) { looking = ORDER[(ORDER.indexOf(looking) + by + ORDER.length) % ORDER.length]; Sound.wake(); Sound.play({ k: 'ui' }); if (Perks.canPlay(career, looking)) { career.at = looking; keep(); } }
    const d = looking, ok = Perks.canPlay(career, d), b = bestOn(d);
    $('start').classList.toggle('new', !career.runs && !career.best[0]);      // no choosing until there's been a first run
    const from = d && ok ? start0(d) : null; $('pick-name').textContent = deskName(d); $('pick-again').hidden = !from || !from.at; $('pick-again').textContent = 'Start this desk again'; sure = 0;
    $('pick-note').textContent = !ok ? `Clear ${d ? Perks.DESKS[d - 1].toLowerCase() : 'any desk'} first` : !d ? (b ? 'Your best: ' + metres(b) : 'How far can you get?') : from.at ? `${men(from.men)}, ${from.at < Sim.TUNE.desks[d].len ? from.at / 100 + '\u00a0m along' : 'at the boss'}` : career.wins[d] ? `Cleared with ${men(career.left[d])}` : from.kit ? `${men(from.men)} ready to march` : b ? `Your best: ${(b / 100).toFixed(2)} of 20 m` : 'A shredder waits at 20\u00a0m';
    $('go').classList.toggle('shut', !ok); $('go').disabled = !ok; $('go').textContent = ok ? 'March' : 'Locked'; setLook(d); if (peek) $('back-pay').textContent = 'Just looking. Nothing here is saved.';
  }
  function home() { Sound.play({ k: 'ui' }); looking = career.at; view.clear(); view.setBest(0); demo(); pick(); nudge(); prev = 0; show('menu'); }
  let pilotT = 0;
  function pilot() {
    if (s.t < pilotT) return; pilotT = s.t + 0.5;
    const near = [-99, -99]; for (const f of s.foes) { const l = Sim.laneOf(f.x); if (f.z < 1) near[l] = Math.max(near[l], f.z); }
    const g = s.gates.filter(g => !g.used).sort((a, b) => b.val - a.val)[0], p = s.parcels.find(p => p.z > -46 && p.z < -4), w = near[0] > near[1] ? 0 : 1;
    let l = Sim.laneOf(s.x); if (s.boss && s.boss.mode === 'aim') l = 1 - s.boss.lane; else if (g) l = g.lane; else if (near[w] > -24) l = w; else if (p) l = p.lane; else if (near[w] > -90) l = w;
    s.tx = Sim.laneX(l);
  }
  // Brass is yours the moment you earn it. `stash` notes down how much this run has made so far, in case the
  // phone closes the page before the end. `bank` pays it in when the run is over.
  function stash() { if (!s.banked) store.set('unbanked', Sim.haul(s)); }
  function bank() {
    if (s.banked) return 0;
    const got = Sim.haul(s); s.banked = true; Perks.bank(career, got); store.set('career', career); store.set('unbanked', 0); return got;
  }
  function backPay() {                             // brass owed when the page opens
    const owed = store.get('unbanked', 0), first = !store.get('career', null), past = first ? Math.min(40, Math.floor(bestOn(0) / 100)) : 0;
    if (Number.isFinite(owed) && owed > 0) { Perks.bank(career, Math.floor(owed)); store.set('unbanked', 0); $('back-pay').textContent = `Your last run was cut short, but its ${Math.floor(owed)} brass is safe.`; }
    if (past > 0) { career.brass += past; $('back-pay').textContent = `Back pay for your best march: ${past} brass.`; }
    store.set('career', career);
  }

  function finish() {
    if (s.banked) return;
    const got = bank(), d = s.dist, D = s.desk, left = Sim.strength(s), next = s.next, record = !(next && next.grade) && Perks.reach(career, D, d); if (!s.over && !s.won) s.endedBy = 'quit'; else if (!s.won) Perks.fall(career, D); keep();
    $('end-title').textContent = s.won ? Perks.DESKS[D] : ENDS[s.endedBy] || 'Overrun'; $('cleared').hidden = !s.won; if (s.won) setTimeout(() => { if (mode === 'over') Sound.play({ k: 'stamp' }); }, 720);
    const gone = s.fight > 0 && !s.won ? Math.floor(100 * (1 - s.boss.hp / s.boss.max)) : 0, closer = gone > 0 && Perks.close(career, D, gone); keep();      // how much of the boss you got through
    $('end-dist').textContent = s.won ? left : gone > 4 ? gone + '%' : metres(d);
    const time = `${Math.floor(s.t / 60)}\u00a0min\u00a0${Math.floor(s.t % 60)}\u00a0s`;
    $('end-best').textContent = s.won ? `soldier${left === 1 ? '' : 's'} left${s.from ? '' : ', in ' + time}${s.had && left > s.had ? '. Your best yet' : ''}` : gone > 4 ? `of the way to ${s.boss.kind === 'cat' ? 'getting rid of him' : 'jamming it'}${closer ? '. Your closest yet' : career.near[D] > gone ? `. Your closest was ${career.near[D]}%` : ''}` : s.fight > 0 ? (s.boss.kind === 'cat' ? 'You woke the boss' : `You reached the ${s.boss.kind}`) : record ? 'Your furthest yet' : 'Your best is ' + metres(bestOn(D));
    $('again').textContent = next && next.desk ? 'March on' : 'Again'; $('again').classList.toggle('long', !!(next && next.desk)); $('home').hidden = career.open < 2 && !career.best[0] && !career.grade;
    $('end-next').textContent = whatNext(D, next, left);
    $('end-kills').textContent = s.kills.toLocaleString('en-GB'); $('end-open').textContent = s.opened;
    const far = Sim.metres(s), jams = s.fromBosses, found = s.brass - jams, extra = got - far - s.brass;
    const parts = [[far, 'for the distance'], [jams, 'for jamming things'], [found, 'from parcels'], [extra, s.pay > 1 ? 'extra for a harder desk' : 'from polish']].filter(p => p[0] > 0).map(p => p.join(' '));
    $('end-brass').innerHTML = `<span><i class="coin"></i><b>+${got}</b> brass</span>` + (parts.length > 1 ? `<span>${parts.join(', ')}</span>` : '');
    const fresh = (s.fresh || []).map(id => Perks.by[id].name); $('end-new').textContent = (fresh.length ? `Now on sale: ${fresh.length > 3 ? fresh.slice(0, 2).join(', ') + ' and ' + (fresh.length - 2) + ' more' : fresh.length > 1 ? fresh.slice(0, -1).join(', ') + ' and ' + fresh[fresh.length - 1] : fresh[0]}.` : '');
    nudge();
    show('over'); chart();
  }
  // Win or lose, the report ends by saying what you'll have next time, so there's always a reason to go again.
  function whatNext(D, next, left) {
    if (next && next.grade) return `That\u2019s the whole tour, on ${Perks.GRADES[career.grade - 1]}. It starts again in ${Perks.GRADES[career.grade]}: a fresh squad, tougher enemies, more brass, and all your perks.`;
    if (next && next.desk) return next.better ? `The ${Sim.heads(career.kit[next.desk])} from your best run march on to ${low(next.desk)}.` : next.joined ? `${next.joined} more join them, and they march on to ${low(next.desk)}.` : `They march on to ${low(next.desk)}, power-ups and all.`;
    if (!D) return ''; const f = start0(D);
    return `Next try: ${f.at ? f.at < s.len ? 'from the bookmark' : 'from the boss\u2019s door' : 'from the start'}, with ${men(f.men)}${f.extra ? `, ${f.extra} of them reinforcements` : ''}.${f.at >= s.len && career.falls[D] > 2 ? ' Or start this desk again, and bring more.' : ''}`;
  }
  // ------------------------------------------------------------------ perks
  const pic = (id, size) => root.Toys.badge(id, Perks.by[id].hex, size);
  const coins = n => n.toLocaleString('en-GB');
  function nudge() {                               // the blue notes: how much brass you have, and how many perks it would buy
    const can = Perks.LIST.filter(p => Perks.canBuy(career, p.id)).length;
    document.querySelectorAll('.to-perks').forEach(b => { b.innerHTML = `Perks<span class="left"><i class="coin"></i>${coins(career.brass)}</span>` + (can ? `<span class="can">${can}</span>` : ''); b.setAttribute('aria-label', `Perks. You have ${career.brass} brass${can ? ', enough for any one of ' + can : ''}.`); });
  }
  function openPerks() { Sound.wake(); Sound.play({ k: 'ui' }); came = mode; cards(); show('perks'); $('perks').scrollTop = 0; }
  function closePerks() { Sound.play({ k: 'ui' }); nudge(); prev = 0; show(came); if (came === 'over') chart(); }
  function toBattle() { if (mode === 'menu' && !Perks.canPlay(career, looking)) return; begin(); }
  function cards(hit) {
    $('wallet-n').textContent = coins(career.brass); const box = $('cards');
    for (const p of Perks.LIST) {
      let el = $('card-' + p.id); if (!Perks.onSale(career, p.id)) { if (el) el.parentNode.remove(); continue; }
      const l = Perks.level(career, p.id), top = p.cost.length, cost = Perks.price(career, p.id), can = Perks.canBuy(career, p.id), w = Perks.words(p.id, Math.min(top, l + 1), l < top ? l : 0);
      if (!el) { el = document.createElement('button'); el.id = 'card-' + p.id; el.append(pic(p.id, 138), document.createElement('span'), document.createElement('span'), document.createElement('span'), document.createElement('span')); el.onclick = () => buy(p.id); const d = document.createElement('div'); d.append(el); box.append(d); }
      const [, name, price, say, holes] = el.children; el.className = 'card' + (can ? ' can' : '');
      name.className = 'name'; name.textContent = p.name;
      price.className = 'price'; price.innerHTML = cost ? `<i class="coin"></i>${cost}` : 'Full';
      say.className = 'say'; say.innerHTML = `${w[0]}${w[1] ? `<s>${w[1]}</s> \u2192 ` : ''}${w[2] ? `<b>${w[2]}</b>` : ''}${w[3]}`;
      holes.className = 'holes'; holes.innerHTML = p.cost.map((c, i) => `<i class="${i < l ? 'out' : ''}${hit === p.id && i === l - 1 ? ' new' : ''}"></i>`).join('');
      el.setAttribute('aria-label', `${p.name}. ${w.join(' ').replace(/ +/g, ' ')} Level ${l} of ${top}. ${cost ? cost + ' brass' : 'You have all of it'}.`);
      if (hit === p.id) { void el.offsetWidth; el.classList.add('hit'); }
    }
    const hid = Perks.LIST.filter(p => !Perks.onSale(career, p.id)).length; $('to-find').hidden = !hid;
    $('to-find').textContent = `${hid} more to find. Pick one up after a stapler and it goes on sale here.`;
    $('refund').hidden = !Perks.spent(career); $('refund').textContent = 'Hand them all back for a full refund'; sure = 0;
  }
  function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function buy(id) {
    const cost = Perks.price(career, id); if (!cost) return;
    if (Perks.buy(career, id)) { store.set('career', career); Sound.play({ k: 'chunk' }); if (navigator.vibrate) try { navigator.vibrate(24); } catch (x) { /* not allowed here */ } cards(id); again($('wallet'), 'up'); }
    else { Sound.play({ k: 'nope' }); again($('wallet'), 'short'); const t = $('card-' + id).children[2]; t.textContent = `${cost - career.brass} short`; setTimeout(() => { if (mode === 'perks') cards(); }, 1100); }
  }
  let sure = 0;
  function refund() {
    if (!sure) { sure = 1; $('refund').textContent = `Sure? You'd get ${coins(Perks.spent(career))} brass back and start with nothing`; return; }
    Perks.refund(career); store.set('career', career); Sound.play({ k: 'coin' }); cards(); again($('wallet'), 'up');
  }

  // Two perks on offer after a stapler: a slip for each, and the one you're lined up with stands out.
  let offered = null;
  function offers() {
    const two = s.gates.filter(g => g.kind === 'perk' && !g.used), box = $('offer');
    if (two.length < 2 || (s.boss && s.boss.t < 1.1)) { if (offered && two.length < 2) { box.hidden = true; $('purse').hidden = false; offered = null; } return; }
    if (offered !== two[0].pair) {
      offered = two[0].pair; box.textContent = ''; say('');
      for (const g of two.slice().sort((a, b) => a.lane - b.lane)) {
        const d = document.createElement('div'), b = document.createElement('b'), p = Perks.by[g.perk], l = s.perk[g.perk] || 0, w = Perks.words(g.perk, l + (p.cost.length > 1 ? Sim.TUNE.field : 1));
        b.append(pic(g.perk, 72), p.name); d.append(b, w[0]); const n = document.createElement('u'); n.textContent = w[2]; d.append(n, w[3]); box.append(d);
      }
      box.hidden = false; $('purse').hidden = true;
    }
    const l = Sim.laneOf(s.x); [...box.children].forEach((d, i) => d.classList.toggle('in', i === l));
  }
  function carry(id) {                             // perks picked up on this run, bottom right
    let el = $('field-' + id); if (!el) { el = document.createElement('div'); el.id = 'field-' + id; el.title = Perks.by[id].name; el.append(pic(id, 108)); $('field').append(el); } else { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  }

  function pause(v) { if (v && mode === 'play') { show('paused'); Sound.sleep(); } else if (!v && mode === 'paused') { Sound.wake(); show('play'); prev = 0; } }
  function mute() { Sound.on = !Sound.on; store.set('sound', Sound.on); $('mute').setAttribute('aria-pressed', String(!Sound.on)); $('mute').setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); }

  async function share(e) {
    const b = e.currentTarget, url = location.href.split(/[?#]/)[0], text = mode === 'over' ? s.won ? `I cleared ${low(s.desk)} in Stationery Front with ${men(Sim.strength(s))} left. Can you?` : `I marched ${metres(s.dist)} in Stationery Front. How far can you get?` : 'Stationery Front: toy soldiers v. the desk drawer.';
    try {
      if (navigator.share) await navigator.share({ title: 'Stationery Front', text, url });
      else { await navigator.clipboard.writeText(text + ' ' + url); const was = b.textContent; b.textContent = 'Link copied'; setTimeout(() => { b.textContent = was; }, 1800); }
    } catch (x) { /* changed their mind */ }
  }

  // Squad size along the ruler, so you can see where it went wrong.
  function chart() {
    const el = $('chart'), W = el.clientWidth || 320, H = innerHeight < 620 ? 104 : 132, L = s.won ? s.log.slice() : s.log.concat([[s.dist + s.fight * 2, 0]]), lo = s.from, far = Math.max(lo + 60, s.dist + s.fight * 2), top = Math.max(8, s.peak), base = H - 30, X = d => 6 + (d - lo) / (far - lo) * (W - 12), Y = n => base - n / top * (base - 34);
    let worst = 0, wi = 0; for (let i = 0; i < L.length; i++) { let j = i; while (j > 0 && L[i][0] - L[j - 1][0] < 45) j--; const drop = L[j][1] - L[i][1]; if (drop > worst) { worst = drop; wi = i; } }
    const wide = far - lo, step = wide > 2600 ? 500 : wide > 1200 ? 200 : wide > 500 ? 100 : 50, first = Math.ceil(lo / step) * step; let t = '';
    for (let d = Math.ceil(lo / step * 10) * step / 10; d <= far; d += step / 10) t += `<path d="M${X(d).toFixed(1)} ${base}v${d % step ? (Math.round(d / step * 10) % 5 ? 4 : 7) : 11}"/>`;
    let n = ''; for (let d = first || step; X(d) < W - 26 && d <= s.len; d += step) n += `<text x="${X(d).toFixed(1)}" y="${H - 6}">${d / 100}</text>`;
    const line = L.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L'), pk = L.reduce((a, p) => p[1] > a[1] ? p : a, [0, 0]);
    const boss = s.marks.filter(m => m.k === 'boss').map((m, i) => `<g class="boss"><path d="M${X(m.d).toFixed(1)} ${base}V${i ? 24 : 17}"/>${i ? '' : `<text x="${Math.max(34, X(m.d)).toFixed(1)}" y="12">stapler</text>`}</g>`).join('');
    const end = s.fight > 0 ? `<g class="boss"><rect x="${X(s.len).toFixed(1)}" y="16" width="${(X(far) - X(s.len)).toFixed(1)}" height="${base - 16}"/><text x="${X(far).toFixed(1)}" y="12" style="text-anchor:end">${BOSS[s.boss.kind].name.toLowerCase()}</text></g>` : '', book = s.marks.filter(m => m.k === 'bookmark').map(m => `<path class="book" d="M${(X(m.d) - 4).toFixed(1)} ${base}V22h8V${base}l-4 -5z"/>`).join('');
    const loot = s.marks.filter(m => m.k !== 'boss' && m.k !== 'end' && m.k !== 'bookmark').map(m => `<circle cx="${X(m.d).toFixed(1)}" cy="${base - 5}" r="3.2"/>`).join('');
    const px = Math.min(W - 60, Math.max(60, X(pk[0]))), wx = Math.min(W - 52, Math.max(52, X(L[wi][0]) - 6));
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Squad size along the ruler: peaked at ${s.peak}, biggest loss ${worst}"><rect class="rule" x="0" y="${base}" width="${W}" height="${H - base}"/>${end}<g class="ticks">${t}</g><g class="nums">${n}<text x="${W - 12}" y="${H - 6}">m</text></g>${boss}${book}<path class="area" d="M${X(L[0][0]).toFixed(1)} ${base}L${line}V${base}Z"/><path class="line" d="M${line}"/><g class="loot">${loot}</g><text class="peak" x="${px.toFixed(1)}" y="${Math.max(12, Y(pk[1]) - 5).toFixed(1)}">${s.peak} at your peak</text>${worst > 3 && Math.abs(wx - px) > 70 && L.length > 3 ? `<text class="worst" x="${wx.toFixed(1)}" y="${Math.min(base - 14, Y(L[wi][1]) - 14).toFixed(1)}">lost ${worst} here</text>` : ''}</svg>`;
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
    $('dist').textContent = metres(s.dist); const p = s.desk ? (s.dist / s.len).toFixed(3) : 0; if (shown.p !== p) { shown.p = p; $('dist').style.setProperty('--p', p); $('dist').classList.toggle('endless', !s.desk); }
    const h = Sim.haul(s); if (shown.haul !== h) { $('purse-n').textContent = h; if (h > (shown.haul || 0) + 1) again($('purse'), 'up'); shown.haul = h; }
    offers();
    const B = s.boss, bar = $('boss'); bar.hidden = !B || B.mode === 'dead' || B.mode === 'leave' || B.mode === 'sleep'; if (B && shown.boss !== B.kind) { shown.boss = B.kind; $('boss-name').textContent = BOSS[B.kind].name; bar.classList.toggle('acts', B.kind !== 'stapler'); } if (B) $('boss-fill').style.width = (100 * B.hp / B.max).toFixed(1) + '%';
    kit();
  }

  function react(ev) {
    for (const e of ev) {
      Sound.play(e);
      if (mode !== 'play') continue;
      if (e.k === 'open' && e.kind === 'brass') { toast('+' + e.n + ' brass', 'brass'); Sound.play({ k: 'coin' }); }
      else if (e.k === 'open') toast(e.kind === 'recruits' ? (e.n ? '+' + e.n + ' soldiers' : 'Squad full') : NAMES[e.kind], e.kind);
      else if (e.k === 'gate' && e.kind === 'perk') { toast(Perks.by[e.perk].name, 'perk'); carry(e.perk); Sound.play({ k: 'perk' }); if (Perks.find(career, e.perk)) (s.fresh = s.fresh || []).push(e.perk); store.set('career', career); hint('field', 'That one stays with this squad. It\u2019s on sale now too, so you can have it for good.'); }
      else if (e.k === 'glue') { toast('Stuck back together', 'recruits'); slowmo = 0.25; }
      else if (e.k === 'gate') toast(e.kind === 'guns' ? 'Guns up' : e.n < 0 ? '\u2212' + -e.n + ' soldiers' : e.n ? '+' + e.n + ' soldiers' : 'Squad full', e.n < 0 ? 'red' : 'recruits');
      else if (e.k === 'manDown') { pain = Math.min(1, pain + 0.4); if (navigator.vibrate) try { navigator.vibrate(18); } catch (x) { /* not allowed here */ } }
      else if (e.k === 'wave') { if (e.n === 1) hint('parcel', 'Shoot the parcel down to 0 to open it, or stop the pins. Your call.'); if (e.n === 2) hint('note', 'Shots go through sticky notes and raise the number. Then walk through it.'); if (s.parcels.some(p => p.kind === 'brass')) hint('brass', 'Brass is no use on this run, but it buys perks that last.'); if (e.n === 3) hint('pick', 'Two parcels, one behind the other. Take one, or be quick and take both.'); if (s.desk && !s.from && e.n - s.first === (s.desk > 1 ? 2 : 5)) hint('goal' + s.desk, ['', 'There\u2019s a shredder at 20\u00a0m. Bring as many soldiers as you can.', 'There\u2019s a typewriter at 20\u00a0m, and it doesn\u2019t like the look of you.', 'Another shredder, and a quicker one. Mind the lamp, it\u2019s on the blink.', 'The boss is at the far end of this desk. He\u2019s asleep, for now.'][s.desk]); if (s.foes.some(f => f.type === 'golf')) hint('golf', 'Nothing stops a golf ball. Be on the other ruler when it gets here.'); }
      else if (e.k === 'fore') toast('Fore!', 'red');
      else if (e.k === 'bookmark') { Perks.mark(career, s.desk, s.save); keep(); stash(); toast('Bookmarked', 'red'); toast('+' + e.n + ' soldiers', 'recruits'); hint('book', 'That\u2019s your place kept. If you fall, you\u2019ll start again from here with this squad.'); }
      else if (e.k === 'bossIn') { toast('Stapler!', 'red'); }
      else if (e.k === 'aim') hint('aim', 'Red ink: staples are coming down that lane. Move!');
      else if (e.k === 'bossDie') { toast('Stapler jammed', 'recruits'); toast('+' + e.n + ' brass', 'brass'); stash(); }
      else if (e.k === 'bossEmpty') toast('Out of staples');
      else if (e.k === 'endIn') { Perks.mark(career, s.desk, s.save); keep(); stash(); hint(e.kind, BOSS[e.kind].how); }
      else if (e.k === 'jam') { const b = BOSS[e.kind], run = s; setTimeout(() => { if (run !== s || mode !== 'play') return; toast(b.jam[s.boss.act - 1], 'recruits'); if (e.n) toast('+' + e.n + ' ' + b.back, 'recruits'); toast('+' + e.pay + ' brass', 'brass'); Sound.play({ k: 'coin' }); }, e.kind === 'cat' ? 3000 : 0); stash(); }
      else if (e.k === 'won') { s.had = career.left[s.desk] || 0; Perks.reach(career, s.desk, s.len); s.next = Perks.clear(career, s.desk, Sim.strength(s), Sim.pack(s)); keep();      // it counts from this moment, even if the page closes during the fanfare
        const run = s, later = (ms, k) => setTimeout(() => { if (run === s && mode === 'play') Sound.play({ k }); }, ms); if (e.kind !== 'cat') slowmo = 0.35; toast(BOSS[e.kind].won, 'recruits'); toast('+' + e.n + ' brass', 'brass'); stash(); say(''); later(e.kind === 'cat' ? 4300 : 1500, 'fanfare'); if (e.kind !== 'cat') later(3400, 'crash'); }
      else if (e.k === 'promote') hint('rank', 'The ruler is full, so recruits now turn soldiers bronze. A bronze one counts as two.');
      else if (e.k === 'over') { const run = s; slowmo = 0.3; setTimeout(() => { if (run === s) finish(); }, 1500); }
    }
  }

  // ------------------------------------------------------------------ the loop
  function tick(dt) {                              // dt in seconds
    if (mode === 'paused' || mode === 'perks') return;
    if (slowmo < 1 && !s.over) slowmo = Math.min(1, slowmo + dt * 0.8);
    if (mode === 'menu') { pilot(); if (s.over) demo(); }
    if (keys && mode === 'play') s.tx = Math.max(-Sim.EDGE, Math.min(Sim.EDGE, s.tx + keys * 19 * dt));
    if (mode !== 'over') {
      const n = dt > 0.026 ? 2 : 1, h = dt * slowmo / n;
      for (let i = 0; i < n; i++) { Sim.step(s, h); view.handle(s.ev, s); react(s.ev); }
    }
    if (mode === 'play' && s.won && s.wonT > (s.boss.kind === 'cat' ? 6.4 : 5.2)) finish();
    const c = mode === 'menu' ? 1 : 0, up = c || (s.won ? -1 : 0); view.cine += (c - view.cine) * Math.min(1, dt * 3.2); view.lift += (up - view.lift) * Math.min(1, dt * (s.won ? 5 : 3.2));
    pain = Math.max(0, pain - dt * 1.7); $('hurt').style.opacity = (calm ? pain * 0.5 : pain).toFixed(2);   // swells and fades, never strobes
    if (mode === 'play') { let near = 0; for (const f of s.foes) if (f.z > -20 && f.z < 1) near++; Sound.heat(Math.min(1, near / 14 + (s.boss ? 0.6 : 0))); Sound.tickDrums(); const B = s.boss, near2 = B ? Math.max(0, 1 + (B.z + 25) / 75) : 0; Sound.drone('motor', !B || B.kind !== 'shredder' || s.won || s.over ? 0 : B.mode === 'sleep' ? 0.35 * near2 : B.mode === 'jam' ? 0.15 : B.mode === 'open' ? 1.25 : 0.9); Sound.drone('purr', !B || B.kind !== 'cat' || s.over ? 0 : B.mode === 'sleep' ? 0.8 * near2 : s.won && s.wonT > 4.2 ? 1 : 0); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (root.__held) return;                       // tests step the clock themselves
    const ms = prev ? now - prev : 16; prev = now; const dt = Math.min(0.05, ms / 1000);
    tick(dt); if (mode !== 'paused' && mode !== 'perks') { view.draw(s, mode === 'over' ? dt : dt * slowmo); if (mode === 'play') words(); view.pace(ms); }
  }

  function start() {
    view = root.View.create($('view'));
    const fit = () => view.resize(innerWidth, innerHeight, devicePixelRatio || 1); fit(); addEventListener('resize', fit);
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches; view.calm = calm; view.onLamp = on => { if (mode === 'play') Sound.play({ k: on ? 'lampOn' : 'lampOff' }); };
    Sound.on = store.get('sound', true); if (!Sound.on) { $('mute').setAttribute('aria-pressed', 'true'); $('mute').setAttribute('aria-label', 'Turn sound on'); }
    backPay(); nudge(); pick();
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (mode === 'menu' && (k === 'arrowleft' || k === 'arrowright')) { if (!$('start').classList.contains('new')) pick(k === 'arrowleft' ? -1 : 1); } else if (k === 'arrowleft' || k === 'a') keys = -1; else if (k === 'arrowright' || k === 'd') keys = 1; else if (k === 'm') mute(); else if (k === 'escape' && mode === 'perks') closePerks(); else if (k === 'p' || k === 'escape') pause(mode === 'play'); else if ((k === ' ' || k === 'enter') && (mode === 'menu' || mode === 'over') && e.target.tagName !== 'BUTTON') toBattle(); else return; e.preventDefault(); });
    addEventListener('keyup', e => { const k = e.key.toLowerCase(); if ((keys < 0 && (k === 'arrowleft' || k === 'a')) || (keys > 0 && (k === 'arrowright' || k === 'd'))) { keys = 0; if (s) s.tx = s.x; } });
    $('go').onclick = toBattle; $('again').onclick = $('perks-go').onclick = begin; $('pick-back').onclick = () => pick(-1); $('pick-next').onclick = () => pick(1); $('home').onclick = home; $('pick-again').onclick = () => { Sound.play({ k: 'ui' }); if (!sure) { sure = 1; $('pick-again').textContent = 'Sure? You\u2019d lose your bookmark'; return; } Perks.restart(career, looking); keep(); pick(); }; document.querySelectorAll('.to-perks').forEach(b => { b.onclick = openPerks; }); $('perks-close').onclick = closePerks; $('refund').onclick = refund; $('pause').onclick = () => { Sound.play({ k: 'ui' }); pause(mode === 'play'); }; $('resume').onclick = () => pause(false); $('mute').onclick = () => { Sound.wake(); mute(); Sound.play({ k: 'ui' }); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); pause(true); prev = 0; } }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => { if (mode === 'over') chart(); });
    $('quit').onclick = () => { Sound.wake(); finish(); };
    document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
    document.querySelectorAll('.share').forEach(b => { b.onclick = share; });
    demo(); show('menu');
    document.body.classList.add('ready'); requestAnimationFrame(frame);
    root.game = { get s() { return s; }, get mode() { return mode; }, get career() { return career; }, view, tick, begin, finish, openPerks, pick, home, step(dt, blind) { tick(dt); view.draw(s, dt, blind); if (mode === 'play' && !blind) words(); } };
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
