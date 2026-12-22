/* Sicherer Rechner für Schmiede-Module: eigener Parser, kein eval (die Sicherheitsrichtlinie verbietet es ohnehin).
   Kann: Zahlen, Namen, + - * / ^, Vergleiche, Klammern und die Funktionen in FN. Sonst nichts. */
const FN = {
  min: Math.min, max: Math.max, runde: (x, n = 0) => { const f = 10 ** Math.max(0, Math.min(6, n)); return Math.round(x * f) / f; }, wurzel: Math.sqrt, abs: Math.abs,
  auf: Math.ceil, ab: Math.floor, wenn: (a, b, c = 0) => (a ? b : c),
};
const ALIAS = { round: 'runde', sqrt: 'wurzel', ceil: 'auf', floor: 'ab', if: 'wenn' };

export function parseExpr(src) {
  const s = String(src || ''); if (s.length > 200) throw new Error('Formel zu lang');
  const tok = []; const re = /\s*(?:(\d+(?:[.,]\d+)?)|([a-zäöüß_][a-z0-9äöüß_]*)|(<=|>=|==|!=|[-+*/^()<>;,]))/giy;
  let i = 0; while (i < s.length) { if (/^\s*$/.test(s.slice(i))) break; re.lastIndex = i; const m = re.exec(s); if (!m) throw new Error('Unbekanntes Zeichen in der Formel'); tok.push(m[1] ? { n: +m[1].replace(',', '.') } : m[2] ? { id: m[2].toLowerCase() } : { op: m[3] }); i = re.lastIndex; }
  let p = 0, depth = 0; const names = new Set();
  const peek = o => tok[p] && tok[p].op === o, eat = o => (peek(o) ? (p++, true) : false);
  const bin = (next, ops) => () => { let a = next(); for (;;) { const o = tok[p] && tok[p].op; if (!o || !ops[o]) return a; p++; const b = next(), f = ops[o], l = a; a = v => f(l(v), b(v)); } };
  function atom() {
    if (++depth > 60) throw new Error('Formel zu verschachtelt');
    try {
      if (eat('-')) { const a = atom(); return v => -a(v); }
      if (eat('(')) { const a = cmp(); if (!eat(')')) throw new Error('Klammer fehlt'); return a; }
      const t = tok[p++]; if (!t) throw new Error('Formel ist unvollständig');
      if (t.n !== undefined) return () => t.n;
      if (t.id) {
        const name = ALIAS[t.id] || t.id;
        if (eat('(')) { if (!Object.hasOwn(FN, name)) throw new Error('Unbekannte Funktion ' + t.id); const args = []; if (!eat(')')) { do args.push(cmp()); while (eat(';') || eat(',')); if (!eat(')')) throw new Error('Klammer fehlt'); } return v => FN[name](...args.map(a => a(v))); }
        names.add(t.id); return v => (Object.hasOwn(v, t.id) ? Number(v[t.id]) || 0 : 0);
      }
      throw new Error('Formel ist ungültig');
    } finally { depth--; }
  }
  const pow = () => { const a = atom(); if (!eat('^')) return a; const b = pow(); return v => a(v) ** b(v); };
  const mul = bin(pow, { '*': (a, b) => a * b, '/': (a, b) => a / b });
  const add = bin(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const cmp = bin(add, { '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) });
  const run = cmp(); if (p !== tok.length) throw new Error('Formel ist ungültig');
  return { names: [...names], run: v => { const r = run(v || {}); return Number.isFinite(r) ? r : null; } };
}
