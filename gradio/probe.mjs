import fs from 'node:fs';
const host = s => 'https://' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.hf.space';
async function ruf(space, name, data, ms = 140000) { const H = host(space), t = Date.now(), r = await fetch(`${H}/gradio_api/call/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) }); const x = await r.text(); if (!r.ok) return { fehler: r.status + ' ' + x.slice(0, 200) }; const id = JSON.parse(x).event_id, g = await fetch(`${H}/gradio_api/call/${name}/${id}`, { signal: AbortSignal.timeout(ms) }); const s = await g.text(); const e = s.split('\n\n').filter(Boolean).pop() || ''; return { ms: Date.now() - t, letzte: e.slice(0, 900), url: (/"url":\s*"([^"]+)"/.exec(e) || [])[1] }; }
async function hol(u, f) { const r = await fetch(u); const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync('gradio/' + f, b); console.log('  Datei', f, b.length, r.headers.get('content-type')); }
const P = 'Editorial photograph of a calm hair salon interior in the morning, large window, oak shelves, one empty styling chair, a glass vase with olive branches, soft north light, 50mm lens, natural materials, quiet, no people, no text';
const L = `[verse]
Li ber çemê Firatê
Ba tê, bîna axê tê
Dilê min li rê dimîne
Heta roj ji nû ve tê

[chorus]
Were, were, em bi hev re
Di bin stêrkan de bimeşin
Dengê me bila bilind be
Heta çiya jî bibihîzin`;
for (const [f, s, n, d] of [
  ['bild-zturbo.webp', 'mcp-tools/Z-Image-Turbo', 'generate', [P, '1728x1296 ( 4:3 )', 7, 9, 3, false]],
  ['bild-klein9.webp', 'black-forest-labs/FLUX.2-klein-9B', 'generate', [P, [], 'Distilled (4 steps)', 7, false, 1024, 768, 4, 1, false]],
  ['lied.mp3', 'victor/ace-step-jam', 'generate', ['Kurdish folk pop ballad, warm male baritone vocal, saz bağlama plucked melody, frame drum daf, soft strings, live studio recording, intimate, 84 bpm, D minor', L, 60, 8, 7, 11, '', 0.8]],
]) { try { const r = await ruf(s, n, d); console.log(s, JSON.stringify(r)); if (r.url) await hol(r.url, f); } catch (e) { console.log(s, 'Fehler', e.message); } }
