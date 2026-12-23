/* WORTFÜHRER: entscheidet, wer dran ist. Rein und ohne Browser, unit-getestet. Ein Schritt sind 32 Millisekunden.
   – Er wartet nicht stur: kurze Antworten enden nach einer kurzen Pause, längere Gedanken bekommen mehr Zeit.
   – Spricht JARVIS, wird er bei einem ersten Laut leiser und verstummt erst, wenn wirklich jemand spricht. Ein Husten unterbricht ihn nicht. */
export function wortfuehrer(tu, { vor = 11, lang = 900, frueh: fr = () => 13 } = {}) {
  let an = 0, still = 0, aktiv = false, laut = 0, F = [], ring = [], leise = false, frueh = false, dauer = 0; const ende = () => { const s = dauer * .032; return s < .9 ? 17 : s < 6 ? 23 : 30; };
  const zurueck = () => { aktiv = false; an = still = laut = dauer = 0; F = []; frueh = false; };
  return { get aktiv() { return aktiv; }, abbrechen: zurueck,
    /** Der Satz ist inhaltlich fertig: nicht länger warten */
    jetzt() { if (!aktiv || !frueh || still < 7) return false; const g = F; zurueck(); tu('satz', { F: g }); return true; },
    schritt(p, x, spricht) {
      const hoch = p > (spricht ? .72 : .52);
      if (!aktiv) { ring.push(x); if (ring.length > vor) ring.shift(); an = hoch ? an + 1 : Math.max(0, an - 2);
        if (spricht && an >= 4 && !leise) { leise = true; tu('leiser'); } if (leise && an === 0) { leise = false; tu('lauter'); }
        if (an >= (spricht ? 9 : 3)) { aktiv = true; F = ring.slice(); ring = []; laut = an; dauer = F.length; still = 0; frueh = false; leise = false; an = 0; tu('beginn', { unterbricht: spricht }); }
        return; }
      F.push(x); dauer++; if (p > .38) { if (frueh) { frueh = false; tu('weiter'); } still = 0; laut++; } else still++;
      if (still === fr() && laut >= 5 && !frueh) { frueh = true; tu('frueh', { F: F.slice() }); }
      if (still >= ende() || dauer >= lang) { const g = F, l = laut; zurueck(); l >= 5 ? tu('satz', { F: g }) : tu('nichts'); }
    } };
}
/** «mhm», «ja», «okay»: zustimmende Laute, nach denen JARVIS weiterredet */
export const nurZuhoeren = t => /^(?:mhm+|hm+|aha|ah|ja+|jo|okay|ok|genau|gut|verstehe|erê|belê|baş e|yes|right|jawohl|stimmt|alles klar|weiter)(?:[.!…, ]+(?:mhm+|hm+|aha|ah|ja+|jo|okay|ok|genau|gut|verstehe|erê|belê|baş e|yes|right|jawohl|stimmt|alles klar|weiter)){0,2}[.!…, ]*$/i.test(String(t || '').trim());
/** Klingt der Satz unfertig? Dann wartet er noch einen Moment, bevor er antwortet. */
export const unfertig = t => /(?:,|…|\.\.\.|\b(?:und|oder|aber|weil|dass|wenn|ob|als|also|denn|sowie|ähm?|öhm?|der|die|das|dem|den|ein|eine|einen|mit|für|von|zu|zum|zur|nach|bei|über|mein|meine|meinen|û|an jî|lê|ku|ji|bi|ji bo))[ .]*$/i.test(String(t || '').trim());
/** Welche Stimme gehört zu diesem Text? */
export function spracheVon(t) { t = ' ' + String(t || '').toLowerCase() + ' '; const k = (t.match(/[êîûş]|\s(?:ez|tu|li|ji|bi|jî|û|ku|ne|di|de|çi|çawa|baş|spas|rojbaş|silav|her|hûn|em|wî|wê|navê|hewa|îro|sibê)(?=[\s,.!?])/g) || []).length, d = (t.match(/\s(?:der|die|das|und|ist|ich|du|nicht|ein|eine|mit|auf|für|von|es|im|am|zu|den|dem|wird|hast)(?=[\s,.!?])/g) || []).length; return k >= 2 && k > d ? 'ku' : 'de'; }
/** 16-Bit-WAV aus Tonstücken */
export function wav(F, rate = 16000) { const n = F.reduce((a, f) => a + f.length, 0), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }; s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true); let o = 44; for (const f of F) for (let i = 0; i < f.length; i++, o += 2) v.setInt16(o, Math.max(-1, Math.min(1, f[i])) * 32767, true); return b; }
export const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
/** Text in Sätze für die Stimme: das erste Stück kurz, damit er sofort anfängt. Abkürzungen, Uhrzeiten und Zahlen bleiben ganz. */
export function saetze(t) { const roh = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[a-zäöüßêîûçş%)»][.!?…]+)\s+(?=[A-ZÄÖÜÇŞÊÎÛ«0-9])/i).filter(Boolean), aus = []; for (let s of roh) { while (s.length > 220) { let i = s.lastIndexOf(', ', 200); if (i < 60) i = s.lastIndexOf(' ', 200); if (i < 40) i = 200; aus.push(s.slice(0, i + 1).trim()); s = s.slice(i + 1).trim(); } if (aus.length && s.length < 18 && aus[aus.length - 1].length < 120 && aus.length > 1) aus[aus.length - 1] += ' ' + s; else if (s) aus.push(s); } if (aus[0] && aus[0].length > 110) { const i = aus[0].indexOf(', ', 28); if (i > 0 && i < 100) aus.splice(0, 1, aus[0].slice(0, i + 1), aus[0].slice(i + 2)); } return aus; }
