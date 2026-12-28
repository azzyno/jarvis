"""Treffsicherheit der Kamera: freie Bilder aus Wikipedia, gleiche Fragen wie ein Mensch. Keine persönlichen Bilder. Die Antworten beurteilt danach ein Mensch oder eine Regel."""
import json, base64, time, io, urllib.request, urllib.parse
from PIL import Image
UA = {'User-Agent': 'jarvis-pruefung/1.0 (https://github.com/azzyno/jarvis)'}; Z = 'https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/os?a=denk'
F = {'produkt': 'Was ist das für ein Gerät oder Produkt? Sag mir genau, was du erkennst.', 'problem': 'Schau dir das an. Was stimmt hier nicht und was soll ich tun?', 'bild': 'Was siehst du auf diesem Bild?', 'schirm': 'Was ist auf diesem Bildschirm offen und was kann ich hier machen?', 'software': 'Mein Computer zeigt das. Was ist passiert und was mache ich jetzt?', 'umgebung': 'Ich stehe gerade davor. Was ist das und wozu dient es?'}
B = [('produkt', 'de', 'Espressokanne'), ('produkt', 'de', 'Thermomix'), ('produkt', 'de', 'Nintendo_Switch'), ('produkt', 'de', 'Vespa'), ('produkt', 'de', 'Lötkolben'), ('produkt', 'en', 'AirPods_Pro'),
     ('problem', 'de', 'Reifenpanne'), ('problem', 'en', 'Capacitor_plague'), ('problem', 'de', 'Schimmelpilz'), ('problem', 'de', 'Rost'), ('problem', 'en', 'Water_damage'), ('problem', 'en', 'Pothole'),
     ('bild', 'de', 'Matterhorn'), ('bild', 'de', 'Zytglogge'), ('bild', 'de', 'Alphorn'), ('bild', 'de', 'Raclette'), ('bild', 'en', 'Newroz_as_celebrated_by_Kurds'), ('bild', 'de', 'Polarlicht'),
     ('schirm', 'en', 'LibreOffice_Calc'), ('schirm', 'en', 'GIMP'), ('schirm', 'en', 'Wireshark'), ('schirm', 'en', 'Audacity_(audio_editor)'), ('schirm', 'en', 'Htop'),
     ('software', 'en', 'Blue_screen_of_death'), ('software', 'en', 'Kernel_panic'), ('software', 'en', 'Black_screen_of_death'),
     ('umgebung', 'de', 'Hydrant'), ('umgebung', 'de', 'Parkscheinautomat'), ('umgebung', 'de', 'Automatisierter_externer_Defibrillator'), ('umgebung', 'de', 'Wärmepumpenheizung'), ('umgebung', 'de', 'Billettautomat')]
def hol(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
A = []
for art, l, t in B:
    r = dict(art=art, titel=t)
    try:
        d = json.loads(hol(f'https://{l}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(t)}')); u = (d.get('originalimage') or d.get('thumbnail') or {}).get('source'); r['bild'] = u; r['was'] = d.get('description') or d.get('extract', '')[:160]
        try: roh = hol(d['thumbnail']['source'].replace('/330px-', '/960px-').replace('/320px-', '/960px-'))
        except Exception: roh = hol(u)
        im = Image.open(io.BytesIO(roh)).convert('RGB'); im.thumbnail((900, 900)); b = io.BytesIO(); im.save(b, 'JPEG', quality=82)
        q = json.dumps(dict(messages=[dict(role='user', content=F[art])], bild='data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode())).encode(); t0 = time.time()
        x = json.loads(urllib.request.urlopen(urllib.request.Request(Z, data=q, headers={**UA, 'Content-Type': 'application/json', 'Origin': 'https://azzyno.github.io', 'x-jarvis-bereich': 'test'}), timeout=90).read()); r.update(antwort=x.get('text'), modell=x.get('modell'), s=round(time.time() - t0, 1))
    except Exception as e: r['fehler'] = str(e)[:200] + (e.read().decode()[:200] if hasattr(e, 'read') else '')
    A.append(r); print(json.dumps(r, ensure_ascii=False), flush=True); time.sleep(7)
json.dump(A, open('aus/sehen.json', 'w'), ensure_ascii=False, indent=1)
