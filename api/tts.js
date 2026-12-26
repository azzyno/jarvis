// JARVIS · Stimme über Google Gemini (gratis-Stufe) → liefert WAV
import { cors, guard } from './_geo.js';
import { zaehle, beleg } from './_zaehler.js';

function cleanKey(v) {
  v = String(v || '');
  const m = v.match(/AIza[0-9A-Za-z_\-]{20,}|AQ\.[A-Za-z0-9_\-.]{20,}/);
  return m ? m[0] : v.replace(/[\s"'`]/g, '');
}
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];   /* jedes hat ein eigenes Tageskontingent */
const VOICES = ['Charon', 'Orus', 'Iapetus', 'Algenib', 'Fenrir', 'Rasalgethi', 'Sadaltager', 'Alnilam', 'Gacrux'];

function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/* starke Modelle zuerst; antwortet eines nach 2,2 Sekunden nicht, startet das nächste daneben. Die erste brauchbare Antwort zählt. */
const STT_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];
const STT_PROMPT = 'Du bist die Spracherkennung von JARVIS, dem Assistenten eines Mannes aus Bern (Schweiz). ' +
  'Er spricht Hochdeutsch oder Schweizerdeutsch (Berndeutsch), manchmal Englisch oder Kurdisch (Kurmancî). ' +
  'Schreibe genau, was er sagt – Schweizerdeutsch in korrektes Hochdeutsch übertragen, Englisch/Kurdisch in der gesprochenen Sprache lassen. ' +
  'Häufige Wörter: JARVIS, Boss, Bern, Köniz, Thun, Münsingen, Shoppyland, Onlyhair, AZZYNO, Kurdistan, Rojava, Başûr, Bakur, Rojhilat, Erbil, Audi S3, BMW M235i, Swisscom, Swiss Life, SMI, Bitcoin, Wetter, Briefing, Tresor. ' +
  'Gib NUR den gesprochenen Text zurück, ohne Anführungszeichen, ohne Kommentar. ' +
  'Kurmancî schreibst du in kurdischer Lateinschrift mit ê, î, û, ç, ş. Kurmancî ist Sprache, nie Geräusch. ' +
  'Bist du unsicher, schreibe, was du am ehesten hörst. Nur wenn gar kein Mensch spricht (Geräusche, Atmen, Stille, Musik), gib genau "-" zurück.';
const STT_KU = 'In dieser Aufnahme spricht ein Mensch, sehr wahrscheinlich Kurdisch (Kurmancî), vielleicht auch Türkisch, Berndeutsch oder Deutsch. Schreibe wortgetreu auf, was er sagt. Kurmancî in kurdischer Lateinschrift mit ê, î, û, ç, ş. Häufige Wörter: rojbaş, silav, îro, sibê, hewa, çawa, li, ji, ez, tu, min, te, kar, mal, Bern, spas, erê, na. Übersetze nicht. Gib nur den Text zurück.';


/* Überlastete Modelle einige Minuten überspringen; langes Nachdenken abschalten, wo das Modell es erlaubt */
const pause = new Map(), ohneSchalter = new Set();
async function stt(req, res, key, audio, mime, zuvor = '') {
  mime = String(mime || 'audio/wav').split(';')[0];
  const mimes = [...new Set([mime, ...(/mp4|m4a|aac/.test(mime) ? ['audio/aac', 'audio/mp4', 'video/mp4'] : /webm/.test(mime) ? ['audio/webm', 'video/webm', 'audio/ogg'] : [])])];
  if (!audio || audio.length < 2000) return res.status(200).json({ text: '' });
  const errs = []; let leer = null, fertig = false; const laufend = new Set();
  const frisch = STT_MODELS.filter(m => (pause.get(m) || 0) < Date.now()), liste = frisch.length ? frisch : STT_MODELS.slice(-2), zusatz = zuvor ? ` JARVIS sagte zuletzt: «${String(zuvor).slice(0, 160)}». Das hilft nur beim Verstehen, schreibe es nicht auf.` : '';
  const hoere = async (model, mt, ku) => {
    const frag = async schalter => { const ac = new AbortController(), to = setTimeout(() => ac.abort(), 8000); laufend.add(ac); try { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: ku ? STT_KU : STT_PROMPT + zusatz }, { inlineData: { mimeType: mt, data: audio } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 600, ...(schalter ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}) } }) }); return [r, await r.json().catch(() => ({}))]; } finally { clearTimeout(to); laufend.delete(ac); } };
    try { let [r, d] = await frag(!ohneSchalter.has(model)); if (r.status === 400 && !ohneSchalter.has(model)) { ohneSchalter.add(model); [r, d] = await frag(false); }
      if (!r.ok) { if (r.status === 429 || r.status >= 500) pause.set(model, Date.now() + 2 * 6e4); if (r.status === 404) pause.set(model, Date.now() + 36e5); await beleg(r.status, JSON.stringify(d)); errs.push(mt + ' ' + model + ': ' + r.status + ' ' + ((d.error && d.error.message) || '').slice(0, 100)); return null; }
      let t = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim().replace(/^["„“']+|["“”']+$/g, '').trim();
      return { text: /^[-–.\s]*$/.test(t) ? '' : t, quelle: model };
    } catch (e) { if (!fertig) { pause.set(model, Date.now() + 6e4); errs.push(model + ': ' + e.message); } return null; } };
  /* gestaffeltes Rennen */
  const rennen = (mt, ku) => new Promise(ja => { let i = 0, offen = 0, nichts = 0, uhr, still = null; const ende = x => { clearTimeout(uhr); ja(x); }, los = () => { clearTimeout(uhr); if (i >= liste.length) { if (!offen) ende(still); return; } const m = liste[i++]; offen++; hoere(m, mt, ku).then(x => { offen--; if (x && x.text) return ende(x); if (x) still = x; if (x && (!ku || ++nichts >= 2)) return ende(x); los(); }); if (i < liste.length) uhr = setTimeout(los, 2200); }; los(); });
  for (const mt of mimes) { let x = await rennen(mt, false); if (x && !x.text && audio.length > 30000) { leer = x.quelle; x = await rennen(mt, true); }   /* Das Gerät hat Sprache erkannt: zweiter Versuch mit Kurmancî im Sinn */
    if (x) { fertig = true; laufend.forEach(a => a.abort()); return res.status(200).json(x); } }
  if (leer) return res.status(200).json({ text: '', quelle: leer });
  return res.status(502).json({ error: 'Ohr nicht verfügbar', details: errs });
}

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

let goodModel = null;

export default async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!guard(req, res, { perMin: 60 })) return;
  const key = cleanKey(process.env.GEMINI_KEY);
  if (!key) return res.status(503).json({ error: 'kein GEMINI_KEY' });
  const q = req.query || {};
  let body = req.body; if (typeof body === 'string') try { body = JSON.parse(body); } catch (e) { body = {}; }
  if (!(await zaehle(body && body.audio ? 'ohr' : 'stimme'))) return res.status(429).json({ error: 'Eigene Tagesgrenze erreicht' });
  if (body && body.audio) return stt(req, res, key, body.audio, body.mime, body.zuvor);
  const text = String((body && body.text) || q.text || '').slice(0, 1200).trim();
  if (!text) return res.status(400).json({ error: 'kein Text' });
  const voice = VOICES.includes((body && body.voice) || q.voice) ? ((body && body.voice) || q.voice) : 'Charon';
  const prompt = text;   // Stilanweisungen würden mitgesprochen – die Stimme Charon ist von Natur aus tief und ruhig
  const errs = []; const deadline=Date.now()+19000;
  for (const model of goodModel ? [goodModel, ...MODELS.filter(m => m !== goodModel)] : MODELS) {
    try {
      const left=deadline-Date.now(); if(left<1000)break; if ((pause.get(model) || 0) > Date.now()) { errs.push(model + ': ruht'); continue; } const ac = new AbortController(); const to = setTimeout(() => ac.abort(), Math.min(left, 7000 + text.length * 18));
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }),
      });
      clearTimeout(to);
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { if (r.status === 429 || r.status >= 500) pause.set(model, Date.now() + 5 * 6e4); if (r.status === 404) pause.set(model, Date.now() + 36e5); await beleg(r.status, JSON.stringify(d)); errs.push(model + ': ' + r.status + ' ' + ((d.error && d.error.message) || '').slice(0, 120)); continue; }
      const part = d.candidates && d.candidates[0] && d.candidates[0].content && (d.candidates[0].content.parts || []).find(p => p.inlineData);
      if (!part) { errs.push(model + ': kein Audio'); continue; }
      const rate = +((part.inlineData.mimeType || '').match(/rate=(\d+)/) || [])[1] || 24000;
      goodModel = model;
      res.setHeader('Content-Type', 'audio/wav'); res.setHeader('X-Model', model); res.setHeader('Access-Control-Expose-Headers', 'X-Model');
      return res.status(200).send(wav(Buffer.from(part.inlineData.data, 'base64'), rate));
    } catch (e) { if (goodModel === model) goodModel = null; pause.set(model, Date.now() + 3 * 6e4); errs.push(model + ': ' + e.message); }   /* wer hängt, ruht, damit der nächste Satz nicht wieder wartet */
  }
  return res.status(502).json({ error: 'Stimme nicht verfügbar', details: errs });
}
