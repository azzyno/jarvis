/* Anmeldung für die native App. Der Passkey gehört zu dieser Adresse, darum bestätigt der Boss hier und die App bekommt die Sitzung zurück.
   Die Sitzung wird für das frische Schlüsselpaar der App verschlüsselt (ECDH P-256, HKDF, AES-GCM). Hier bleibt nichts gespeichert, im Verlauf steht nur Verschlüsseltes. */
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), roh = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const DIENST = 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/os?a=', T = new TextEncoder();
/** Verpackt den Text so, dass nur der Besitzer des privaten Schlüssels ihn öffnet. Rein, unit-getestet. */
export async function verpacke(text, k, probe) {
  const fremd = await crypto.subtle.importKey('raw', roh(k), { name: 'ECDH', namedCurve: 'P-256' }, false, []), mein = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), g = await crypto.subtle.deriveBits({ name: 'ECDH', public: fremd }, mein.privateKey, 256);
  const s = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: T.encode(probe), info: T.encode('jarvis-app-sitzung') }, await crypto.subtle.importKey('raw', g, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']), n = crypto.getRandomValues(new Uint8Array(12));
  return { probe, k: b64(await crypto.subtle.exportKey('raw', mein.publicKey)), n: b64(n), d: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: n }, s, T.encode(text))) };
}
export const gueltig = (k, probe) => { try { const r = roh(k); return r.length === 65 && r[0] === 4 && /^[\w-]{16,64}$/.test(probe || ''); } catch (e) { return false; } };
async function ruf(a, body, token) { const r = await fetch(DIENST + a, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }), d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Der Server antwortet gerade nicht.'); return d; }
async function anmelden(k, probe) {
  const o = await ruf('login-start', {}), c = await navigator.credentials.get({ publicKey: { ...o, challenge: roh(o.challenge), allowCredentials: (o.allowCredentials || []).map(x => ({ ...x, id: roh(x.id) })), extensions: { prf: { eval: { first: T.encode('jarvis-infinity-tresor-schluessel') } } } } });
  const d = await ruf('login-finish', { id: b64(c.rawId), clientDataJSON: b64(c.response.clientDataJSON), authenticatorData: b64(c.response.authenticatorData), signature: b64(c.response.signature) }); if (!d.token) throw new Error('Der Server hat keine Sitzung geliefert.');
  const f = c.getClientExtensionResults && c.getClientExtensionResults().prf, p = f && f.results && f.results.first; if (p) await ruf('tresor-face', { prf: b64(p) }, d.token).catch(() => {});
  return 'jarvis-anmeldung://fertig?' + new URLSearchParams(await verpacke(d.token, k, probe));
}
if (typeof document !== 'undefined' && document.querySelector('#los')) {
  const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), k = q.get('k'), probe = q.get('probe'), los = $('#los');
  if (!gueltig(k, probe)) { $('#titel').textContent = 'Nur für die App'; $('#text').textContent = 'Diese Seite öffnet sich von selbst, wenn du dich in der JARVIS-App anmeldest.'; los.hidden = true; }
  los.onclick = async () => { los.disabled = true; $('#fehler').textContent = ''; try { location.href = await anmelden(k, probe); } catch (e) { $('#fehler').textContent = e.name === 'NotAllowedError' ? 'Abgebrochen. Du kannst es nochmals versuchen.' : e.message; } los.disabled = false; };
}
