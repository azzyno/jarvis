// Private briefing configuration and read-only Google adapters. No new Vercel function.
export function settings(input = {}) {
  const clean = v => typeof v === 'string' ? v.trim().slice(0,120) : '';
  const clock = (v, fallback) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : fallback;
  return { ort: clean(input.ort), ziel: clean(input.ziel), morgen: clock(input.morgen,'06:00'), abend: clock(input.abend,'20:00'), kalender: input.kalender === true, mail: input.mail === true };
}
export function localParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const p = Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return { day:`${p.year}-${p.month}-${p.day}`, minutes:+p.hour*60 + +p.minute };
}
export function dueBriefings(config, date = new Date()) {
  const {minutes} = localParts(date);
  return ['morgen','abend'].filter(art=> { const [h,m]=settings(config)[art].split(':').map(Number); const delta=minutes-h*60-m; return delta>=0 && delta<60; });
}
export function googleConfigured(env, type) {
  return !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env[type==='mail'?'GMAIL_REFRESH_TOKEN':'CALENDAR_REFRESH_TOKEN']);
}
async function json(url, options = {}) {
  const r=await fetch(url,{...options,signal:AbortSignal.timeout(8000)});
  if(!r.ok) throw new Error('Google HTTP '+r.status);
  return r.json();
}
async function googleToken(env,type) {
  const d=await json('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:env[type==='mail'?'GMAIL_REFRESH_TOKEN':'CALENDAR_REFRESH_TOKEN'],grant_type:'refresh_token'})});
  if(!d.access_token) throw new Error('Google Token fehlt');
  return {Authorization:'Bearer '+d.access_token};
}
export async function googleOverview(config, env=process.env, now=new Date()) {
  const task=async(type, read)=>{
    if(!config[type]) return {status:'deaktiviert'};
    if(!googleConfigured(env,type)) return {status:'verbindung_erforderlich'};
    try { return {status:'live',stand:new Date().toISOString(),...await read(await googleToken(env,type))}; }
    catch {return {status:'fehler'};}
  };
  const [kalender,mail]=await Promise.all([
    task('kalender',async headers=>{
      // Query a rolling 48h window; show only upcoming/current events. Timestamps in Europe/Zurich.
      const q=new URLSearchParams({timeMin:now.toISOString(),timeMax:new Date(+now+48*3600000).toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'25',timeZone:'Europe/Zurich',fields:'nextPageToken,items(summary,start,end,status)'});
      const d=await json('https://www.googleapis.com/calendar/v3/calendars/primary/events?'+q,{headers});
      return {termine:(d.items||[]).filter(e=>e.status!=='cancelled').map(e=>({titel:String(e.summary||'Termin').slice(0,160),start:e.start?.dateTime||e.start?.date,end:e.end?.dateTime||e.end?.date})),weitere:!!d.nextPageToken};
    }),
    task('mail',async headers=>{
      const d=await json('https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX?fields=messagesUnread',{headers});
      return {ungelesen:Number.isFinite(d.messagesUnread)?d.messagesUnread:null};
    })
  ]);
  return {kalender,mail};
}
export function privateBrief(config, overview, route, art='morgen', now=new Date()) {
  const lines=[];
  if(config.ziel) {
    if(route?.verkehr) lines.push(`Aktuelle Fahrtberechnung ${route.start.name} nach ${route.ziel.name}: ${route.verkehr.minuten_mit_verkehr} Minuten mit Verkehr${route.verkehr.stau_minuten!=null?', davon '+route.verkehr.stau_minuten+' Minuten Verzögerung':''}.`);
    else if(route?.auto) lines.push(`Aktuelle Fahrtberechnung ${route.start.name} nach ${route.ziel.name}: ungefähr ${route.auto.minuten_ohne_verkehr} Minuten ohne Live-Verkehr. Die aktuelle Staulage ist unbekannt.`);
    else lines.push('Deine hinterlegte Route konnte nicht abgerufen werden.');
  }
  if(config.kalender) {const k=overview.kalender; const today=localParts(art==='abend'?new Date(+now+24*3600000):now).day; const events=(k.termine||[]).filter(e=>e.start&&(e.start.length===10?e.start===today:localParts(new Date(e.start)).day===today)); lines.push(k.status==='live'?(events.length?(art==='abend'?'Termine morgen: ':'Heutige verbleibende Termine: ')+events.slice(0,5).map(e=>`${e.start.length===10?'ganztägig':new Date(e.start).toLocaleTimeString('de-CH',{timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit'})} ${e.titel}`).join('; ')+'.':(art==='abend'?'Keine morgigen Termine im abgerufenen Kalender.':'Keine weiteren heutigen Termine im abgerufenen Kalender.')): 'Der Kalender konnte nicht gelesen werden.');}
  if(config.mail) lines.push(overview.mail.status==='live'&&overview.mail.ungelesen!=null?`Im Gmail-Posteingang sind ${overview.mail.ungelesen} ungelesene Nachrichten.`:'Gmail konnte nicht gelesen werden.');
  return lines.join('\n');
}
