/* JARVIS · Stimme (gratis, über Google Gemini)
   Mikrofon antippen → sprechen → nach kurzer Pause hört er auf → Antwort mit Stimme.
   Genau der Ablauf, der im Selbsttest auf dem iPhone funktioniert hat. */
(() => {
  const API = (location.hostname === 'azzyno.github.io' ? 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/' : new URL('/api/', location.origin).href);
  const $ = s => document.querySelector(s);
  const B = document.body;
  let state = 'idle', hist = [], level = 0, turn = 0;
  const set = (s, label) => { state = s; B.dataset.v = s; $('#capS').textContent = label || ({ idle: 'Bereit', listening: 'JARVIS hört zu', thinking: 'JARVIS denkt', speaking: 'JARVIS spricht' })[s]; };
  const say = t => { $('#capT').textContent = t; };
  set('idle', 'Mikrofon aus · tippen zum Einschalten');

  /* ---------- Ton ausgeben: ein einziges <audio>, beim ersten Tippen freigeschaltet ---------- */
  const player = new Audio(); player.playsInline = true; player.setAttribute('playsinline', ''); player.preload='auto'; player.hidden=true; document.body.appendChild(player);
  const silentPCM=new Uint8Array(1644),silentView=new DataView(silentPCM.buffer); for(const [at,str] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])for(let i=0;i<str.length;i++)silentPCM[at+i]=str.charCodeAt(i); silentView.setUint32(4,1636,true);silentView.setUint32(16,16,true);silentView.setUint16(20,1,true);silentView.setUint16(22,1,true);silentView.setUint32(24,8000,true);silentView.setUint32(28,16000,true);silentView.setUint16(32,2,true);silentView.setUint16(34,16,true);silentView.setUint32(40,1600,true);
  const SILENT='data:audio/wav;base64,'+btoa(String.fromCharCode(...silentPCM));
  let lastText='',lastBlob=null,voiceRequest=null;
  const replay=document.createElement('button');replay.id='jvReplay';replay.type='button';replay.textContent='▶ Stimme testen';replay.setAttribute('aria-label','JARVIS Stimme testen oder letzte Antwort anhören');replay.hidden=true;document.body.appendChild(replay);   // nur sichtbar, wenn Safari den Ton blockiert hat
  let unlocked = false, nativeUtterance = null, recognition = null, networkVoice = null, nativeDone = null;
  const timedFetch = async (url,opts={},ms=8000) => { const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);try{return await fetch(url,{...opts,signal:ac.signal});}finally{clearTimeout(t);} };
  const isMobile = /iPhone|iPad|Android/.test(navigator.userAgent)||matchMedia('(max-width:700px)').matches;
  function nativeSpeak(text) { return new Promise(resolve=>{ if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){resolve(false);return;} let finished=false,t; const finish=ok=>{if(finished)return;finished=true;clearTimeout(t);nativeDone=null;nativeUtterance=null;resolve(ok);};nativeDone=()=>finish(false);try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);nativeUtterance=u;u.lang='de-DE';u.rate=.94;u.pitch=.82;const voices=speechSynthesis.getVoices();const v=voices.find(v=>/^de/i.test(v.lang)&&/markus|martin|daniel|hans|male|yannick/i.test(v.name))||voices.find(v=>v.lang==='de-CH')||voices.find(v=>/^de/i.test(v.lang));if(v)u.voice=v;u.onend=()=>finish(true);u.onerror=()=>finish(false);t=setTimeout(()=>{speechSynthesis.cancel();finish(false)},Math.max(8000,text.length*130));speechSynthesis.resume();speechSynthesis.speak(u);}catch{finish(false)}}); }
  function cancelNative(){try{recognition?.abort();}catch{}recognition=null;try{window.speechSynthesis?.cancel();}catch{}if(nativeDone)nativeDone();}
  const unlock = () => { if (unlocked||stopPlay) return; try {player.src=SILENT; const p=player.play();unlocked=true;p?.catch(()=>{unlocked=false});}catch{unlocked=false} };
  let stopPlay = null;
  function play(blob) {
    return new Promise(resolve=>{
      if(stopPlay)stopPlay();
      const url=URL.createObjectURL(blob);let done=false,t;
      const fin=ok=>{if(done)return;done=true;clearTimeout(t);player.onended=player.onerror=player.onloadedmetadata=null;level=0;stopPlay=null;URL.revokeObjectURL(url);resolve(ok);};
      t=setTimeout(()=>{player.pause();fin(false)},60000);
      player.onended=()=>fin(true);player.onerror=()=>fin(false);player.onloadedmetadata=()=>{if(Number.isFinite(player.duration)){clearTimeout(t);t=setTimeout(()=>{player.pause();fin(false)},Math.max(4000,player.duration*1000+3500));}};
      stopPlay=()=>{player.pause();fin(false)};
      player.src=url;player.volume=1;player.muted=false;
      try{player.play().then(()=>{unlocked=true;level=.4}).catch(()=>{unlocked=false;fin(false)})}catch{fin(false)}
    });
  }
  async function speak(text,id,preferGesture=false) {
    if(!text||id!==turn)return;
    say(text);lastText=text;lastBlob=null;replay.hidden=true;replay.disabled=true;
    if(rec&&rec.state!=='inactive'){state='speaking';try{rec.stop()}catch{}}closeMic();set('speaking');
    let spoken=false,reason='';
    try{
      // Safari requires a user gesture for its device voice; cloud audio uses the unlocked element.
      if(preferGesture&&networkVoice===false)spoken=await nativeSpeak(text);
      if(id!==turn||spoken)return;
      const ttsPause=+localStorage.getItem('tts_pause_until')||0;   // Kontingent der Cloud-Stimme erschöpft → eine Stunde Gerätestimme
      if(networkVoice!==false&&Date.now()>ttsPause){
        const ac=new AbortController();voiceRequest=ac;const timeout=setTimeout(()=>ac.abort(),22000);
        try{const ttsReq=()=>fetch(API+'tts',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({text:text.slice(0,900),voice:(()=>{try{return JSON.parse(localStorage.getItem('jv_voice')||'"Charon"')}catch{return 'Charon'}})()}),signal:ac.signal});let r=await ttsReq();if(r.status>=500&&r.status!==504){await new Promise(x=>setTimeout(x,900));r=await ttsReq();}if(!r.ok){const d=await r.json().catch(()=>({}));if(/quota|429/i.test(JSON.stringify(d.details||'')))localStorage.setItem('tts_pause_until',String(Date.now()+36e5));throw Error(/quota|429/i.test(JSON.stringify(d.details||''))?'Kontingent der Cloud-Stimme erschöpft – Gerätestimme aktiv':(d.error||('HTTP '+r.status)))}if(!/audio\//i.test(r.headers.get('content-type')||''))throw Error('Keine Audiodaten');window.AE_VOICE_MODEL=r.headers.get('X-Model')||'';const b=await r.blob();if(!b.size)throw Error('Leere Audiodaten');if(id!==turn)return;lastBlob=new Blob([b],{type:'audio/wav'});spoken=await play(lastBlob);if(!spoken)reason='Safari blockiert automatische Wiedergabe';}finally{clearTimeout(timeout);if(voiceRequest===ac)voiceRequest=null}
      }
      if(id===turn&&!spoken&&!preferGesture&&!lastBlob)spoken=await nativeSpeak(text);
    }catch(e){reason=e.name==='AbortError'?'Sprachserver antwortet zu langsam':e.message;if(id===turn&&!lastBlob)spoken=await nativeSpeak(text);}
    finally{window.AE_VOICE={spoken,reason,at:Date.now(),model:window.AE_VOICE_MODEL||'',device:!lastBlob&&spoken};if(id===turn){replay.disabled=false;replay.textContent='▶ Antwort anhören';replay.hidden=!!spoken;if(!spoken){set('idle',reason||'Ton blockiert – „Antwort anhören“ tippen');}else if(hands)afterTurn();else set('idle','Tippen zum Sprechen');}}
  }
  replay.addEventListener('click',()=>{
    const blob=lastBlob,text=lastText||'Guten Tag, Boss. JARVIS ist bereit.';
    stopAll();
    const id=++turn;
    if(blob){say(text);set('speaking');replay.disabled=true;play(blob).then(ok=>{if(id!==turn)return;replay.disabled=false;replay.hidden=!!ok;set('idle',ok?'Bereit':'Safari blockiert Audio – Ton prüfen');});}
    else{unlock();speak(text,id,true);}
  });

  /* ---------- Agenten: wer arbeitet gerade (sichtbar, mit Protokoll) ---------- */
  const AGENT = { jarvis_weather: 'ATLAS', jarvis_world_briefing: 'ATLAS', jarvis_news_search: 'ATLAS', jarvis_cameras: 'ATLAS', jarvis_flights: 'ATLAS', jarvis_satellites: 'ATLAS', jarvis_city_3d: 'ATLAS', jarvis_planet: 'ATLAS',
    jarvis_market_lookup: 'LEDGER', jarvis_get_portfolio: 'LEDGER', jarvis_route: 'MOTION', jarvis_memory_search: 'MEMORY', jarvis_memory_save: 'MEMORY', jarvis_open_vault: 'SENTINEL', jarvis_briefing: 'OMEGA CORE', jarvis_show_module: 'OMEGA CORE', jarvis_vision: 'VISION', jarvis_finance_summary: 'LEDGER', jarvis_vehicles: 'MOTION', jarvis_kurdistan: 'ATLAS', jarvis_open_center: 'OMEGA CORE' };
  window.ACT = window.ACT || [];
  const act = (agent, was, ok) => { ACT.unshift({ t: new Date(), agent, was, ok }); ACT.length = Math.min(ACT.length, 40); };
  window.VOICE = { get phones() { return phones; }, get unlocked() { return unlocked; }, setPhones: on => { phones = !!on; try { localStorage.setItem('jv-phones', on ? '1' : '0'); } catch (e) {} }, say: t => { unlock(); return speak(clean(t), ++turn); }, history: () => hist.slice(), stop: () => stopAll(), unlock: () => unlock(), get hands() { return hands; }, startHands: () => { setHands(true); if (state !== 'speaking' && state !== 'thinking') listen(); } };

  /* ---------- Gehirn ---------- */
  const clean = t => String(t || '').replace(/[*_#`>]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  async function localAnswer(text){if(window.AE_LOCAL){const a=await window.AE_LOCAL(text);if(a)return a;}const t=text.toLowerCase();if(/^(hallo|hey|hi|guten (morgen|abend|tag)|jarvis)[!. ]*$/i.test(t))return 'Hallo, Boss. Ich bin bereit.';if(/wie spät|uhrzeit|welcher tag|datum/.test(t))return 'Boss, es ist '+new Date().toLocaleString('de-CH',{timeZone:'Europe/Zurich',weekday:'long',hour:'2-digit',minute:'2-digit'})+'.';if(/wetter/.test(t)){const r=await timedFetch(API+'weather?lat=46.948&lon=7.4474',{},6000);const d=await r.json();if(r.ok&&Number.isFinite(d.jetzt?.temp))return 'Boss, in Bern sind es '+Math.round(d.jetzt.temp)+' Grad, '+d.jetzt.wetter+'.';}return null;}
  async function withContext(h) {   // OMEGA 2080: aktueller Kontext (Tag, Arbeitsort, Wetter, Weg, Erinnerungen) → Folgefragen werden verstanden
    try { if (window.JV_CONTEXT) { const c = await Promise.race([window.JV_CONTEXT(), new Promise(r => setTimeout(() => r(''), 2500))]); if (c) return [{ role: 'system', content: c }, ...h]; } } catch (e) {}
    return h;
  }
  async function think(text) {
    const id = ++turn; set('thinking'); if (!/^\[/.test(text)) say('„' + text + '“');
    closeMic();
    try{const answer=await localAnswer(text);if(id!==turn)return;if(answer)return speak(answer,id);}catch{}
    hist.push({ role: 'user', content: text });
    try {
      for (let round = 0; round < 5; round++) {
        const r = await timedFetch(API + 'chat', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ messages: await withContext(hist.slice(-20)) }) },14000);
        const d = await r.json(); if (!r.ok || !d.message) throw new Error(d.error || 'keine Antwort');
        if (id !== turn) return;
        const m = d.message; hist.push(m);
        if (m.tool_calls && m.tool_calls.length) {
          for (const tc of m.tool_calls) {
            let a = {}; try { a = JSON.parse(tc.function.arguments || '{}'); } catch (e) {}
            const f = window.APP && APP.tools[tc.function.name], ag = AGENT[tc.function.name] || 'OMEGA CORE', was = tc.function.name.replace('jarvis_', '').replace(/_/g, ' ');
            set('thinking', ag + ' · ' + was);
            let out, ok = true; try { out = f ? await f(a) : 'Werkzeug nicht verfügbar.'; } catch (e) { out = 'Fehler: ' + e.message; ok = false; }
            act(ag, was + (a && Object.keys(a).length ? ' (' + Object.values(a).join(', ').slice(0, 40) + ')' : ''), ok && !/^Fehler/.test(String(out)));
            if (id !== turn) return;
            hist.push({ role: 'tool', tool_call_id: tc.id, content: String(out).slice(0, 6000) });
          }
          continue;
        }
        return speak(clean(m.content) || 'Erledigt, Boss.', id);
      }
      return speak('Das war mir zu verschachtelt, Boss. Bitte kürzer.', id);
    } catch (e) {
      hist=[]; if (id === turn) { setHands(false);return speak('Boss, das KI-Modell ist nicht verbunden oder nicht erreichbar. Uhrzeit und Wetter in Bern kann ich bereits abrufen.',id); }
    } finally { if (hist.length > 40) hist = hist.slice(-30); }
  }

  /* ---------- Ohr: Mikrofon nur solange du sprichst ---------- */
  let ctx = null, stream = null, rec = null, vadT = null;
  function wav16(ab) {
    const src = ab.getChannelData(0), ratio = ab.sampleRate / 16000, len = Math.floor(src.length / ratio), pcm = new Int16Array(len);
    for (let i = 0; i < len; i++) { const a = Math.floor(i * ratio), b = Math.min(src.length, Math.floor((i + 1) * ratio)); let v = 0; for (let j = a; j < b; j++) v += src[j]; v /= Math.max(1, b - a); pcm[i] = Math.max(-1, Math.min(1, v)) * 32767; }
    const buf = new ArrayBuffer(44 + len * 2), dv = new DataView(buf), w = (p, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(p + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + len * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, len * 2, true);
    new Int16Array(buf, 44).set(pcm); const by = new Uint8Array(buf); let bin = ''; for (let i = 0; i < by.length; i += 32768) bin += String.fromCharCode.apply(null, by.subarray(i, i + 32768)); return btoa(bin);
  }
  /* Freihändig: JARVIS hört dauernd zu. Das Mikrofon bleibt offen, solange er zuhört und denkt,
     und wird nur geschlossen, während er spricht (sonst schaltet das iPhone auf leisen Hörer). */
  let phones = (() => { try { return localStorage.getItem('jv-phones') === '1'; } catch (e) { return false; } })();
  let hands = false; // explicit opt-in, never restart microphone after a greeting
  let an = null, src = null, vadD = new Float32Array(1024);
  const MIME = () => ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
  async function openMic() {
    if (stream) return true;
    if (!navigator.mediaDevices || !window.MediaRecorder) { say('Dieses Gerät kann hier nicht aufnehmen – bitte schreiben.'); return false; }
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume().catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      src = ctx.createMediaStreamSource(stream); an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
      stream.getAudioTracks()[0].onended = () => { closeMic(); if (hands && state === 'listening') setTimeout(() => listen(), 800); };
      return true;
    } catch (e) { say('Mikrofon blockiert: Einstellungen → Apps → Safari → Mikrofon „Erlauben“.'); set('idle', 'Mikrofon gesperrt'); hands = false; return false; }
  }
  function closeMic() { clearInterval(vadT); try { src && src.disconnect(); } catch (e) {} try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {} stream = null; src = null; an = null; level = 0; }
  async function listen() {
    if(document.hidden)return;
    if(isMobile && networkVoice!==true){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(SR){try{const n=new SR();recognition=n;n.lang='de-CH';n.interimResults=false;n.continuous=false;set('listening','JARVIS hört zu');n.onresult=e=>{if(recognition!==n)return;recognition=null;const t=e.results?.[0]?.[0]?.transcript;if(t)think(t);else set('idle','Nicht verstanden');};n.onerror=()=>{if(recognition===n){recognition=null;setHands(false);set('idle','Spracherkennung nicht verfügbar – bitte schreiben');}};n.onend=()=>{if(recognition===n){recognition=null;setHands(false);set('idle','Tippen zum Sprechen');}};n.start();return;}catch{recognition=null;}}if(networkVoice===false){setHands(false);set('idle','Bitte schreiben – Cloud-Spracherkennung fehlt');return;}}
    if (!(await openMic())) return;
    if (rec && rec.state !== 'inactive') return;
    const mime = MIME(), chunks = []; rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const me = rec; rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
    let spoke = 0, silent = 0, total = 0, floor = .01, recycle = false;
    rec.onstop = async () => {
      clearInterval(vadT); level = 0;
      if (state !== 'listening') { if (!hands) closeMic(); return; }
      if (recycle || spoke < .3) {                       // nur Stille/Geräusch: neue Aufnahme, Mikro bleibt offen (kein Knacken)
        if (hands) return listen();
        closeMic(); set('idle', 'Nichts gehört'); say('Ich habe nichts gehört, Boss.'); return;
      }
      set('thinking', 'Verstehe …');
      try {
        const blob = new Blob(chunks, { type: me.mimeType || mime }); let audio, m = 'audio/wav';
        try { audio = wav16(await ctx.decodeAudioData(await blob.arrayBuffer())); }
        catch (e) { m = blob.type; audio = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(blob); }); }
        const r = await timedFetch(API + 'tts', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ audio, mime: m }) },12000); if(!r.ok)throw new Error('Spracherkennung nicht verfügbar');
        const j = await r.json().catch(() => ({}));
        if (j.text && j.text.replace(/\W/g, '').length > 1) think(j.text);
        else if (hands) { set('listening'); listen(); }
        else { closeMic(); set('idle', 'Nicht verstanden'); say('Ich habe dich nicht verstanden, Boss.'); }
      } catch (e) { setHands(false);closeMic();set('idle','Spracherkennung nicht erreichbar – bitte schreiben'); }
    };
    rec.start(); set('listening', hands ? 'JARVIS hört zu · freihändig' : 'JARVIS hört zu'); if (!hands) say('Ich höre, Boss …');
    vadT = setInterval(() => {
      if (!an) return;
      an.getFloatTimeDomainData(vadD); let s = 0; for (const v of vadD) s += v * v; const rms = Math.sqrt(s / vadD.length);
      level = Math.min(1, rms * 9); total += .1;
      if (!spoke) floor = Math.min(.03, floor * .92 + rms * .08);
      if (rms > Math.max(.008, floor * 2.4)) { spoke += .1; silent = 0; } else if (spoke) silent += .1;
      if (spoke > .3 && silent > 1.3 || total > 25) { clearInterval(vadT); try { me.stop(); } catch (e) {} }
      else if (!spoke && total > (hands ? 15 : 7)) { recycle = true; clearInterval(vadT); try { me.stop(); } catch (e) {} }
    }, 100);
  }
  function afterTurn() { if (hands) { set('listening'); setTimeout(() => { if (hands && state === 'listening') listen(); }, 350); } }
  function setHands(on) { hands = on; try { localStorage.setItem('jv-hands', on ? '1' : '0'); } catch (e) {} }
  function stopAll() { turn++; if(voiceRequest){voiceRequest.abort();voiceRequest=null;} replay.disabled=false;replay.hidden=true;cancelNative(); if (stopPlay) stopPlay(); setHands(false); if (rec && rec.state !== 'inactive') { state = 'idle'; try { rec.stop(); } catch (e) {} } closeMic(); set('idle', 'Mikrofon aus · tippen zum Einschalten'); }

  $('#mic').addEventListener('click', () => {
    unlock();
    if (state === 'speaking' || state === 'thinking') { stopAll(); return; }   // unterbrechen
    if (state === 'listening') { stopAll(); return; }                       // Mikrofon aus
    setHands(false); listen();
  });
  $('#ask').addEventListener('submit', e => { e.preventDefault(); const q = $('#q'); const t = q.value.trim(); if (!t) return; unlock(); q.value = ''; q.blur(); if (state !== 'idle') stopAll(); think(t); });

  timedFetch(API+'chat',{},8000).then(r=>r.json()).then(d=>{networkVoice=!!d.gemini;}).catch(()=>{networkVoice=false;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();});
  /* ---------- Welle um das Mikrofon ---------- */
  const cv = $('#wave'), g = cv.getContext('2d'); let ph = 0, sm = 0;
  (function draw() {
    sm += (level - sm) * .2; ph += .06; g.clearRect(0, 0, 120, 120);
    if (state !== 'idle') {
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let a = 0; a <= Math.PI * 2 + .01; a += .08) { const r = 34 + 4 * k + sm * 12 * Math.sin(a * (3 + k) + ph * (1 + k * .3)) + (state === 'thinking' ? 2 * Math.sin(ph * 2 + a * 6) : 0); const x = 60 + r * Math.cos(a), y = 60 + r * Math.sin(a); a ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = `rgba(168,134,74,${.5 - k * .14})`; g.lineWidth = 1.2; g.stroke();
      }
    }
    setTimeout(()=>requestAnimationFrame(draw), state==='idle'?220:40);
  })();
})();
