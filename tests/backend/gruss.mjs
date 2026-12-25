import assert from 'node:assert/strict'; import { gruss } from '../../api/_leitung.js'; import { phase } from '../../api/_werk.js';
const z = t => Date.parse(t); for (const [t, g, p] of [['2026-12-25T23:12:00Z', 'Es ist spät', /^Nacht/], ['2026-12-26T06:00:00Z', 'Guten Morgen', /^Morgen/], ['2026-07-01T12:00:00Z', 'Guten Tag', /^Tag/], ['2026-12-26T18:00:00Z', 'Guten Abend', /^Abend/], ['2026-12-26T22:30:00Z', 'Es ist spät', /^Nacht/]]) { assert.equal(gruss(z(t)), g, t); assert.match(phase(z(t)), p); }
console.log('GRUSS: 5 von 5 bestanden');
