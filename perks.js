/* perks.js: what brass buys, and everything you keep between runs. There's no drawing in here and no saving,
   just names, prices and arithmetic. What each perk does to the game, and by how much, is in TUNE in sim.js. */
(function (root) {
  'use strict';
  const Sim = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.Sim, P = Sim.TUNE.perk;
  const pc = v => Math.round(v * 100) + '%', n = v => String(v);

  // say:  what it does, with # where the number goes
  // cost: brass for each level in turn
  // The first six are on sale from the start. The rest go on sale once you've picked one up after a stapler.
  const LIST = [
    { id: 'box', name: 'Bigger box', hex: '#4a8f38', as: n, say: 'Start each desk with # more soldiers.', cost: [12, 25, 50, 95, 170], sale: 1 },
    { id: 'sharp', name: 'Pencil sharpener', hex: '#d9730d', as: pc, say: 'Every shot hits # harder.', cost: [20, 40, 75, 140, 240], sale: 1 },
    { id: 'opener', name: 'Letter opener', hex: '#5b727c', as: pc, say: 'Parcels need # fewer hits.', cost: [10, 18, 35, 65, 120], sale: 1 },
    { id: 'carbon', name: 'Carbon paper', hex: '#3f4a52', as: n, say: 'Every parcel of recruits holds # extra.', cost: [20, 40, 80, 150], sale: 1 },
    { id: 'popper', name: 'Party popper', hex: '#8b4fa3', as: n, say: ['Start with a bazooka.'], cost: [150], sale: 1 },
    { id: 'polish', name: 'Brass polish', hex: '#a97210', as: pc, say: 'Earn # more brass.', cost: [30, 75, 160], sale: 1 },
    { id: 'stub', name: 'Spare eraser', hex: '#d44d68', as: n, say: 'An eraser at the start, and after each stapler, that rubs out #.', cost: [35, 80, 170] },
    { id: 'fluid', name: 'Correction fluid', hex: '#20879c', as: n, say: ['Minus notes start at 0.'], cost: [60] },
    { id: 'remover', name: 'Staple remover', hex: '#cb3022', as: n, say: 'Every stapler you jam pays # more brass.', cost: [35, 80, 160] },
    { id: 'tape', name: 'Sticky tape', hex: '#7f8430', as: pc, say: 'A sticky strip in front of you slows enemies by #.', cost: [18, 45, 100] },
    { id: 'punch', name: 'Hole punch', hex: '#2f7d6b', as: pc, say: '# of shots go through and hit the next one too.', cost: [25, 55, 110, 200] },
    { id: 'band', name: 'Elastic band', hex: '#a2572a', as: pc, say: '# of shots bounce across to the other track.', cost: [28, 65, 140] },
    { id: 'glue', name: 'Glue stick', hex: '#2f80ad', as: n, say: 'Once a run, when the last soldier falls, # get stuck back together.', cost: [50, 110, 220] },
  ];
  const by = {}; for (const p of LIST) by[p.id] = p;

  // The desks, in the order they're unlocked. 0 has no shredder and never ends. How hard each one is lives in TUNE in sim.js.
  const DESKS = ['Endless', 'The craft table', 'The study', 'The night shift', 'The boss\u2019s desk'], LAST = DESKS.length - 1;
  const GRADES = ['HB', 'H', '2H', '3H', '4H', '5H', '6H', '7H', '8H', '9H'];      // times round the tour, each harder than the last

  // The words for having `to` levels of a perk, split round the number. If you already have some, it says what changes.
  function words(id, to, from) {
    const p = by[id], top = P[id][1] + Sim.TUNE.field; to = Math.min(to, top);
    if (Array.isArray(p.say)) return [p.say[Math.min(to, p.say.length) - 1], '', '', ''];
    const [a, b] = p.say.split('#');
    return [a, from ? p.as(P[id][0] * Math.min(from, top)) : '', p.as(P[id][0] * to), b];
  }

  // ------------------------------------------------------------------ a career: what's kept between runs
  // perks: levels you own. found: what's on sale to you. open: the furthest desk you've unlocked. at: the one you're playing.
  // wins: times each desk was cleared. best: cm reached on each. left: most soldiers left after clearing each. near: the closest you've come to beating each boss, in %.
  // kit: the squad waiting to march onto each desk. book: a bookmark part-way along one. falls: times beaten from the same place.
  // grade: how many times you've been all the way round. All of the above, bar the endless record, starts again each time.
  const fresh = () => { const c = { v: 3, brass: 0, perks: {}, found: {}, runs: 0, earned: 0, open: 1, at: 1, wins: {}, best: {}, left: {}, near: {}, kit: {}, book: {}, falls: {}, grade: 0 }; for (const p of LIST) if (p.sale) c.found[p.id] = 1; return c; };
  function tidy(raw) {                             // whatever was saved, made safe to use
    const c = fresh(), int = (x, most) => (Number.isFinite(x) && x > 0 ? Math.min(Math.floor(x), most) : 0);
    if (!raw || typeof raw !== 'object') return c;
    c.brass = int(raw.brass, 1e6); c.runs = int(raw.runs, 1e6); c.earned = int(raw.earned, 1e7);
    for (const p of LIST) {
      const l = int(raw.perks && raw.perks[p.id], P[p.id][1]); if (l) c.perks[p.id] = l;
      if (l || (raw.found && raw.found[p.id])) c.found[p.id] = 1;
    }
    for (const k of ['wins', 'best', 'left', 'near']) for (let d = 0; d <= LAST; d++) { const v = int(raw[k] && raw[k][d], k === 'near' ? 99 : 1e7); if (v) c[k][d] = v; }
    c.grade = int(raw.grade, GRADES.length - 1); c.open = Math.max(1, int(raw.open, LAST)); if (Number.isInteger(raw.at) && canPlay(c, raw.at)) c.at = raw.at;
    const squad = k => {                           // a saved squad, or nothing if it doesn't add up
      if (!k || !Array.isArray(k.men)) return null;
      let room = Sim.TUNE.maxMen; const men = Array.from({ length: Sim.TUNE.maxRank }, (_, i) => { const n = int(k.men[i], room); room -= n; return n; });
      return room === Sim.TUNE.maxMen ? null : { men, rapid: int(k.rapid, Sim.TUNE.rapidMax), rounds: int(k.rounds, 99), bazooka: int(k.bazooka, 9), eraser: int(k.eraser, 999), picked: (Array.isArray(k.picked) ? k.picked : []).filter(id => by[id] && Sim.FIELD.includes(id)).slice(0, 40), wave: int(k.wave, 999) };
    };
    for (let d = 1; d <= c.open; d++) {
      const kit = squad(raw.kit && raw.kit[d]), b = raw.book && raw.book[d], at = b && [0.5, 1].map(x => x * Sim.TUNE.desks[d].len).find(x => x === b.at), mark = at && squad(b.kit);
      if (d > 1) c.kit[d] = kit || usual(d, c.left[d - 1]);       // desks cleared before squads marched on get a fair one to start with
      if (mark) c.book[d] = { at, kit: mark };
      const f = int(raw.falls && raw.falls[d], 99); if (f) c.falls[d] = f;
    }
    return c;
  }
  const level = (c, id) => c.perks[id] || 0;
  const onSale = (c, id) => !!c.found[id];
  const price = (c, id) => (level(c, id) < P[id][1] ? by[id].cost[level(c, id)] : 0);       // 0 when you have all of it
  const canBuy = (c, id) => onSale(c, id) && price(c, id) > 0 && price(c, id) <= c.brass;
  function buy(c, id) {
    if (!canBuy(c, id)) return false;
    c.brass -= price(c, id); c.perks[id] = level(c, id) + 1; return true;
  }
  const spent = c => LIST.reduce((a, p) => a + p.cost.slice(0, level(c, p.id)).reduce((x, y) => x + y, 0), 0);
  function refund(c) { c.brass += spent(c); c.perks = {}; }
  function find(c, id) { const first = !onSale(c, id); c.found[id] = 1; return first; }      // true if it has just gone on sale
  function bank(c, got) { c.brass += got; c.earned += got; c.runs++; }

  const canPlay = (c, d) => (d ? d <= c.open : !!(c.best[0] || c.wins[1] || c.grade));       // endless opens with the first win, or if you'd already played it
  function reach(c, d, cm) { if (cm <= (c.best[d] || 0) || cm < 30) return false; c.best[d] = Math.round(cm); return true; }   // true if it's a record

  function close(c, d, pct) { const was = c.near[d] || 0; if (pct <= was) return false; c.near[d] = pct; return was > 0; }     // true if you've been here before and this was closer

  // The tour. Clear a desk and the squad marches on to the next. Fall, and you start again from the last bookmark, with the squad you had there.
  function place(c, d) {                                                          // where a march along desk d starts, and who with
    if (!d) return null;
    const b = c.book[d]; return { at: b ? b.at : 0, kit: b ? b.kit : c.kit[d] || null, aid: c.falls[d] || 0 };
  }
  function mark(c, d, save) {                                                     // reached a bookmark. If you've been here before, the better squad is kept
    const old = c.book[d]; if (!save || (old && (old.at > save.at || (old.at === save.at && Sim.might(old.kit) >= Sim.might(save.kit))))) return false;
    c.book[d] = save; delete c.falls[d]; return true;
  }
  const fall = (c, d) => { if (d) c.falls[d] = (c.falls[d] || 0) + 1; };
  const restart = (c, d) => { delete c.book[d]; delete c.falls[d]; };             // back to the near end
  function clear(c, d, left, kit) {                                               // says what happens next
    const out = { desk: 0, unlocked: false, joined: 0, better: false, grade: false };
    c.wins[d] = (c.wins[d] || 0) + 1; c.left[d] = Math.max(c.left[d] || 0, left); delete c.near[d]; restart(c, d);
    if (d < LAST) {
      out.joined = Sim.topUp(kit, Sim.TUNE.desks[d + 1].camp[0]); out.better = !!c.kit[d + 1] && Sim.might(c.kit[d + 1]) >= Sim.might(kit);     // a better squad has been this way before
      if (!out.better) { c.kit[d + 1] = kit; if (!c.book[d + 1]) delete c.falls[d + 1]; }
      out.desk = c.at = d + 1; if (d === c.open) { c.open++; out.unlocked = true; }
    } else if (c.grade < GRADES.length - 1) {                                     // all the way round. Off we go again
      c.grade++; out.grade = true; out.desk = c.at = c.open = 1; const best = c.best[0]; for (const k of ['wins', 'best', 'left', 'near', 'kit', 'book', 'falls']) c[k] = {}; if (best) c.best[0] = best;
    }
    return out;
  }
  function visit(c, d, door) {                                                    // a look round, for ?desk= and ?boss= in the address: every desk open, with the squad most people bring
    c.open = LAST; c.at = d; c.book = {}; c.falls = {}; for (let i = 2; i <= LAST; i++) c.kit[i] = usual(i);
    if (door) c.book[d] = { at: Sim.TUNE.desks[d].len, kit: usual(Math.min(LAST, d + 1)) };
  }
  // The squad most people arrive with, for a save from before they marched on by themselves.
  function usual(d, left) { const k = Sim.TUNE.desks[d].usual, n = Math.max(left || 0, k.men); return { men: Sim.ranks(n), rapid: k.rapid, rounds: k.rounds, bazooka: k.bazooka, eraser: 0, picked: [], wave: k.wave }; }

  const Perks = { LIST, DESKS, GRADES, by, words, fresh, tidy, level, onSale, price, canBuy, buy, spent, refund, find, bank, canPlay, reach, close, place, mark, fall, restart, clear, visit };
  if (typeof module !== 'undefined' && module.exports) module.exports = Perks; else root.Perks = Perks;
})(typeof self !== 'undefined' ? self : this);
