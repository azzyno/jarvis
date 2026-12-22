/* Kleine DOM-Helfer ohne Framework. Texte werden immer als Text gesetzt (kein innerHTML mit Daten). */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? el.style.setProperty(sk, sv) : (el.style[sk] = sv);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
let toastT = 0;
export function toast(msg, ms = 3200, action = null) {
  const t = document.getElementById('toast'); if (!t) return;
  t.replaceChildren(h('span', { text: msg }), ...(action ? [h('button', { type: 'button', text: action.text, onclick: () => { t.hidden = true; action.run(); } })] : [])); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
}
export const badge = s => h('span', { class: 'badge', 'data-s': s, text: s });
export const fmtTime = (d = new Date()) => d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' });
export function greeting(d = new Date()) {
  const hr = +d.toLocaleString('de-CH', { hour: '2-digit', hour12: false, timeZone: 'Europe/Zurich' });
  return hr >= 5 && hr < 11 ? 'Guten Morgen' : hr < 17 && hr >= 11 ? 'Guten Tag' : hr >= 17 && hr < 22 ? 'Guten Abend' : 'Noch wach';
}
