/* Zukunftslabor: Vermögen über die Jahre. Hypothetisch, Annahmen offen. Reproduzierbar (fester Startwert), unit-getestet. */
export const PROFILES = { spar: { name: 'Sparkonto', mu: .005, sg: 0 }, vorsichtig: { name: 'Vorsichtig', mu: .03, sg: .06 }, ausgewogen: { name: 'Ausgewogen', mu: .05, sg: .11 }, mutig: { name: 'Mutig', mu: .07, sg: .16 } };
export function simulate({ start, monthly, years, profile = 'ausgewogen', inflation = .01, runs = 1500, keep = 0 }) {
  const { mu, sg } = PROFILES[profile], Y = Math.max(1, Math.min(40, Math.round(years))), res = Array.from({ length: Y + 1 }, () => new Float64Array(runs)); let s = 4711;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, m = Math.log(1 + mu) - sg * sg / 2;
  for (let k = 0; k < runs; k++) { let v = start; res[0][k] = v; for (let y = 1; y <= Y; y++) { const z = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), r = Math.exp(m + sg * z); v = v * r + monthly * 12 * Math.sqrt(r); res[y][k] = v; } }
  const paid = Array.from({ length: Y + 1 }, (_, y) => start + monthly * 12 * y), band = res.map((a, y) => { const b = a.slice().sort(), q = p => b[Math.floor(p * (runs - 1))]; return { y, low: q(.1), mid: q(.5), high: q(.9), paid: paid[y] }; });
  /* einzelne Verläufe für die Darstellung im Raum: gleichmässig über die Ränge verteilt */
  const order = keep ? [...res[Y].keys()].sort((a, b) => res[Y][a] - res[Y][b]) : [], paths = Array.from({ length: keep }, (_, i) => { const k = order[Math.floor(i / Math.max(1, keep - 1) * (runs - 1))]; return res.map(a => a[k]); });
  return { paths, band, end: band[Y], real: band[Y].mid / Math.pow(1 + inflation, Y), loss: res[Y].filter(v => v < paid[Y] - 1e-6).length / runs, years: Y };
}
