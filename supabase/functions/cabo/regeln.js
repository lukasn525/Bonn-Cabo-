// Spielregeln und Räume für den Online-Modus.
// Alles Geheime bleibt hier: sicht() schickt jedem nur, was er sehen darf.

const MAX = 4, PAUSE = 90_000;
const TEXT = {
  weg: 'Diesen Raum gibt es nicht.', voll: 'Der Raum ist schon voll.', laeuft: 'Das Spiel läuft schon.',
  name: 'Bitte gib einen Namen ein.', doppelt: 'Der Name ist im Raum schon vergeben.', fremd: 'Du bist nicht in diesem Raum.',
  zug: 'Das geht gerade nicht.', stau: 'Bitte versuch es noch einmal.',
};
class Nein extends Error {}
const nein = k => { throw new Nein(TEXT[k]); };
const pruef = (ok, k = 'zug') => { if (!ok) nein(k); };

function zufall(n) {
  const a = new Uint32Array(1), max = Math.floor(2 ** 32 / n) * n;
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}
function deck() {
  const d = [];
  for (let v = 0; v < 14; v++) for (let k = 0; k < (v % 13 ? 4 : 2); k++) d.push(v);
  for (let i = d.length - 1; i > 0; i--) { const j = zufall(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  // Nummern erst nach dem Mischen, sonst würden sie den Wert verraten.
  return d.map((v, id) => ({ id, v }));
}
const summe = p => p.cards.reduce((s, c) => s + c.v, 0);

function austeilen(S) {
  S.deck = deck(); S.held = null; S.caller = null; S.res = null; S.show = []; S.step = 'start';
  for (const p of S.pl) { p.cards = S.deck.splice(0, 4); p.look = []; p.ready = false; }
  S.disc = [S.deck.pop()]; S.cur = S.round % S.pl.length; S.phase = 'peek';
}
function werten(S) {
  const s = S.pl.map(summe), low = Math.min(...s), sieg = S.caller !== null && s[S.caller] === low;
  const kam = S.pl.findIndex(p => p.cards.map(c => c.v).sort((a, b) => a - b).join() === '12,12,13,13');
  S.res = S.pl.map((p, i) => {
    let pts = s[i], half = false;
    if (kam >= 0) pts = i === kam ? 0 : 50;
    else if (sieg) pts = i === S.caller ? 0 : s[i];
    else if (s[i] === low) pts = 0;
    else if (i === S.caller) pts += 10;
    p.score += pts;
    if (p.score === 100 && !p.half) { p.score = 50; p.half = half = true; }
    return { sum: s[i], pts, half };
  });
  S.over = S.pl.some(p => p.score > 100); S.phase = 'end';
}
function melde(S, t, i, x = {}) { S.ev = { n: (S.ev?.n || 0) + 1, t, who: S.pl[i]?.token, ...x }; }
function weiter(S) {
  S.pl.forEach(p => { p.look = []; }); S.step = 'start';
  S.cur = (S.cur + 1) % S.pl.length;
  if (S.cur === S.caller || !S.deck.length) werten(S);
}
function entfernen(S, i) {
  const [p] = S.pl.splice(i, 1);
  S.ev = { n: (S.ev?.n || 0) + 1, t: 'weg', name: p.name };
  if (S.phase === 'lobby') return;
  if (S.pl.length < 2) { S.phase = 'lobby'; S.round = 0; S.over = false; S.pl.forEach(q => { q.score = 0; q.half = false; }); return; }
  if (S.phase === 'end') { S.res.splice(i, 1); return; }
  S.disc.unshift(...p.cards);
  const dran = S.cur === i, rief = S.caller === i;
  if (dran && S.held) { S.disc.push(S.held); S.held = null; }
  if (S.cur > i) S.cur--;
  S.cur %= S.pl.length;
  if (rief) S.caller = null; else if (S.caller > i) S.caller--;
  if (S.phase === 'peek') { if (S.pl.every(q => q.ready)) S.phase = 'turn'; return; }
  if (dran) { S.step = 'start'; if (S.cur === S.caller || !S.deck.length) werten(S); }
  // Der Rufer ist weg: Die Runde endet, statt ohne Ende weiterzulaufen.
  if (rief && S.phase === 'turn') werten(S);
}

function zug(S, i, b, jetzt) {
  const p = S.pl[i], a = b.a, dran = S.phase === 'turn' && S.cur === i;
  const eigene = id => p.cards.find(c => c.id === id);
  const fremd = id => { for (const q of S.pl) if (q !== p) { const c = q.cards.find(c => c.id === id); if (c) return { q, c }; } };
  if (a === 'leave') return entfernen(S, i);
  if (a === 'end') {
    // Der Ersteller beendet das Spiel für alle: zurück in den Warteraum.
    pruef(i === 0 && S.phase !== 'lobby');
    Object.assign(S, { phase: 'lobby', round: 0, over: false, deck: [], disc: [], held: null, caller: null, res: null, show: [] });
    S.pl.forEach(q => { q.score = 0; q.half = false; q.cards = []; q.look = []; q.ready = false; });
    S.ev = { n: (S.ev?.n || 0) + 1, t: 'ende', name: p.name }; return;
  }
  if (a === 'kick') {
    const k = S.phase === 'turn' ? S.cur : S.phase === 'peek' ? S.pl.findIndex(q => !q.ready) : -1;
    pruef(k >= 0 && k !== i && jetzt - S.at > PAUSE); return entfernen(S, k);
  }
  if (a === 'start') { pruef(S.phase === 'lobby' && i === 0 && S.pl.length > 1); S.round = 0; S.ev = null; return austeilen(S); }
  if (a === 'next') {
    pruef(S.phase === 'end'); S.ev = null;
    if (S.over) { S.round = 0; S.over = false; S.pl.forEach(q => { q.score = 0; q.half = false; }); } else S.round++;
    return austeilen(S);
  }
  if (a === 'peek') {
    pruef(S.phase === 'peek' && !p.ready && !p.look.length && Array.isArray(b.ids) && b.ids.length === 2 && b.ids[0] !== b.ids[1] && b.ids.every(eigene));
    p.look = b.ids; return;
  }
  if (a === 'ready') {
    pruef(S.phase === 'peek' && p.look.length === 2); p.look = []; p.ready = true;
    if (S.pl.every(q => q.ready)) S.phase = 'turn';
    return;
  }
  pruef(dran);
  if (S.step === 'start') {
    if (a === 'cabo') { pruef(S.caller === null); S.show = []; S.caller = i; melde(S, 'cabo', i); return weiter(S); }
    pruef(a === 'draw' || a === 'take'); S.show = [];
    S.held = a === 'draw' ? S.deck.pop() : S.disc.pop(); S.open = a === 'take'; S.step = 'held';
    return melde(S, a, i, S.open ? { v: S.held.v } : {});
  }
  if (S.step === 'held') {
    const d = S.held;
    if (a === 'back') { pruef(S.open); S.disc.push(d); S.held = null; S.step = 'start'; return melde(S, 'back', i); }
    if (a === 'swap') {
      pruef(Array.isArray(b.ids) && b.ids.length && new Set(b.ids).size === b.ids.length && b.ids.every(eigene));
      const alt = p.cards.filter(c => b.ids.includes(c.id)), at = p.cards.indexOf(alt[0]); S.held = null;
      if (alt.some(c => c.v !== alt[0].v)) { S.disc.push(d); S.show = b.ids; melde(S, 'miss', i, { vals: alt.map(c => c.v) }); return weiter(S); }
      p.cards[at] = d; p.cards = p.cards.filter(c => !alt.includes(c)); S.disc.push(...alt);
      melde(S, 'swap', i, { at, k: alt.length, v: alt[0].v, ids: [d.id] }); return weiter(S);
    }
    pruef(!S.open);
    if (a === 'drop') { S.disc.push(d); S.held = null; melde(S, 'drop', i, { v: d.v }); return weiter(S); }
    pruef(a === 'act' && d.v >= 7 && d.v <= 12);
    S.disc.push(d); S.held = null; S.step = d.v < 9 ? 'own' : d.v < 11 ? 'spy' : 'trade';
    return melde(S, 'act', i, { v: d.v });
  }
  if (S.step === 'looked') { pruef(a === 'done'); return weiter(S); }
  if (a === 'look') {
    const f = S.step === 'own' ? { q: p, c: eigene(b.id) } : S.step === 'spy' ? fremd(b.id) : null;
    pruef(f?.c); p.look = [b.id]; S.step = 'looked';
    return melde(S, 'look', i, { wen: f.q.token, at: f.q.cards.indexOf(f.c), ids: [b.id] });
  }
  pruef(S.step === 'trade');
  if (a === 'skip') { melde(S, 'skip', i); return weiter(S); }
  const m = eigene(b.id), f = fremd(b.von); pruef(a === 'trade' && m && f);
  const x = p.cards.indexOf(m), y = f.q.cards.indexOf(f.c); p.cards[x] = f.c; f.q.cards[y] = m;
  melde(S, 'trade', i, { wen: f.q.token, at: x, at2: y, ids: [m.id, f.c.id] }); weiter(S);
}

export function sicht(S, i, jetzt) {
  const n = S.pl.length, dreh = k => k === null || k < 0 ? null : (k - i + n) % n, idx = t => S.pl.findIndex(p => p.token === t);
  const out = { phase: S.phase, round: S.round, over: S.over, code: S.code, host: i === 0, step: S.step, idle: jetzt - S.at > PAUSE,
    pl: S.pl.map((_, k) => S.pl[(k + i) % n]).map((p, k) => ({ name: p.name, score: p.score, ready: !!p.ready,
      cards: (p.cards || []).map(c => S.phase === 'end' || S.show?.includes(c.id) || (k === 0 && p.look.includes(c.id)) || S.pl[i].look?.includes(c.id) ? c : { id: c.id }) })) };
  if (S.phase !== 'lobby') Object.assign(out, { cur: dreh(S.cur), caller: dreh(S.caller), left: S.deck.length, disc: S.disc.slice(-2), heldOpen: !!S.open,
    held: S.held && (S.open || S.cur === i ? S.held : { id: S.held.id }), res: S.res && S.res.map((_, k) => S.res[(k + i) % n]) });
  if (S.ev) { const { who, wen, ...e } = S.ev; out.ev = { ...e, p: who ? dreh(idx(who)) : null, q: wen ? dreh(idx(wen)) : null }; }
  return out;
}

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const sauber = s => String(s ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 12);

// lager: get(code) -> {state, version} | null · insert(code, state) -> bool · update(code, version, state) -> bool
export async function bearbeite(b, lager, jetzt = Date.now()) {
  try {
    if (b?.a === 'create') {
      const name = sauber(b.name); pruef(name, 'name');
      const token = crypto.randomUUID();
      for (let k = 0; k < 8; k++) {
        const code = Array.from({ length: 4 }, () => ABC[zufall(ABC.length)]).join('');
        const S = { code, phase: 'lobby', round: 0, over: false, at: jetzt, pl: [{ name, token, score: 0, half: false }] };
        if (await lager.insert(code, S)) return { ok: true, code, token, v: 1, g: sicht(S, 0, jetzt) };
      }
      nein('stau');
    }
    const code = String(b?.code ?? '').toUpperCase(); pruef(/^[A-Z]{4}$/.test(code), 'weg');
    for (let k = 0; k < 5; k++) {
      const r = await lager.get(code); pruef(r, 'weg');
      const S = r.state;
      let i = typeof b.token === 'string' ? S.pl.findIndex(p => p.token === b.token) : -1, token = b.token;
      if (b.a === 'state') {
        pruef(i >= 0, 'fremd');
        const g = sicht(S, i, jetzt);
        return b.v === r.version && !g.idle ? { ok: true, same: true } : { ok: true, v: r.version, g };
      }
      if (b.a === 'join' && i < 0) {
        const name = sauber(b.name); pruef(name, 'name'); pruef(S.phase === 'lobby', 'laeuft'); pruef(S.pl.length < MAX, 'voll');
        pruef(!S.pl.some(p => p.name.toLowerCase() === name.toLowerCase()), 'doppelt');
        token = crypto.randomUUID(); i = S.pl.push({ name, token, score: 0, half: false }) - 1;
      } else if (b.a !== 'join') { pruef(i >= 0, 'fremd'); zug(S, i, b, jetzt); }
      S.at = jetzt;
      if (await lager.update(code, r.version, S)) {
        i = S.pl.findIndex(p => p.token === token);
        return { ok: true, code, token, v: r.version + 1, g: i < 0 ? null : sicht(S, i, jetzt) };
      }
    }
    nein('stau');
  } catch (e) {
    if (e instanceof Nein) return { ok: false, error: e.message };
    throw e;
  }
}
