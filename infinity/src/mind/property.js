/* Immobilien-Rechner: Schweizer Faustregeln aus dem bisherigen JARVIS. Reine Funktionen, unit-getestet.
   Kalkulatorisch: 5 % Zins, 1 % Nebenkosten, Amortisation auf zwei Drittel in 15 Jahren, Kosten höchstens ein Drittel des Einkommens. */
export function afford({ price, equity, pk = 0, income, rate = 1.8, calc = 5 }) {
  const cost = (p, z) => { const m = Math.max(0, p - equity); return m * z / 100 + p * .01 + Math.max(0, m - p * 2 / 3) / 15; };
  const hard = equity - Math.min(pk, equity), ratio = income > 0 ? cost(price, calc) / income : Infinity;
  let lo = 0, hi = 1e8; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; cost(m, calc) <= income / 3 && equity >= m * .2 && hard >= m * .1 ? lo = m : hi = m; }
  const ok = { equity: price > 0 && equity >= price * .2, hard: price > 0 && hard >= price * .1, ratio: ratio <= 1 / 3 };
  return { mortgage: Math.max(0, price - equity), ltv: price ? Math.max(0, price - equity) / price : 0, ratio, month: cost(price, rate) / 12, monthBank: cost(price, calc) / 12, max: Math.floor(lo / 1000) * 1000, ok, all: ok.equity && ok.hard && ok.ratio };
}
export function rent({ price, month, equity, rate = 1.8, costs = 1, empty = 3 }) {
  const gross = month * 12, noi = gross * (1 - empty / 100) - price * costs / 100, cash = noi - Math.max(0, price - equity) * rate / 100;
  return { gross: price ? gross / price : 0, net: price ? noi / price : 0, cash, onEquity: equity ? cash / equity : 0 };
}
