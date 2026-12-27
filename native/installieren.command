#!/bin/bash
# JARVIS auf dein iPhone bringen, gratis und mit den offiziellen Werkzeugen von Apple.
# Braucht: einen Mac mit Xcode 26, deine Apple-ID in Xcode (Einstellungen, Accounts) und dein iPhone am Kabel.
# Alle sieben Tage nochmals doppelklicken. Dein Gedächtnis bleibt, es liegt auf deinem Server.
set -uo pipefail; cd "$(dirname "$0")"; halt() { echo; echo "HALT: $1"; echo; read -r -p "Enter zum Schliessen" _; exit 1; }; sag() { echo; echo "• $1"; }
command -v xcodebuild >/dev/null && xcodebuild -version >/dev/null 2>&1 || halt "Xcode fehlt oder wurde noch nie geöffnet. Hol es gratis im Mac App Store und öffne es einmal."
V=$(xcodebuild -version | awk 'NR==1{print int($2)}'); [ "$V" -ge 26 ] || halt "Du hast Xcode $V. Nötig ist Xcode 26 oder neuer."
sag "Suche deine Apple-ID in Xcode"
TEAM=$(defaults read com.apple.dt.Xcode IDEProvisioningTeams 2>/dev/null | awk -F'= ' '/teamID/{gsub(/[;" ]/,"",$2); print $2; exit}')
[ -n "$TEAM" ] || TEAM=$(defaults read com.apple.dt.Xcode IDEProvisioningTeamByIdentifier 2>/dev/null | awk -F'= ' '/teamID/{gsub(/[;" ]/,"",$2); print $2; exit}')
[ -n "$TEAM" ] || halt "In Xcode ist noch keine Apple-ID angemeldet. Xcode öffnen, Einstellungen, Accounts, Plus, Apple-ID. Dann nochmals doppelklicken."
sag "Suche dein iPhone"; J=$(mktemp); xcrun devicectl list devices --json-output "$J" >/dev/null 2>&1
read -r UDID GERAET < <(python3 - "$J" <<'P'
import json,sys
try: L=json.load(open(sys.argv[1]))['result']['devices']
except Exception: L=[]
L=[d for d in L if d.get('hardwareProperties',{}).get('platform')=='iOS' and d.get('hardwareProperties',{}).get('deviceType')=='iPhone']; L.sort(key=lambda d: d.get('connectionProperties',{}).get('tunnelState')!='connected')
print(L[0]['hardwareProperties']['udid'], L[0]['deviceProperties'].get('name','iPhone')) if L else print('')
P
) || true
[ -n "${UDID:-}" ] || halt "Kein iPhone gefunden. Kabel einstecken, auf dem iPhone «Vertrauen» tippen."; echo "  $GERAET"
if ! command -v xcodegen >/dev/null; then sag "Hole das Projektwerkzeug XcodeGen"; T=$(mktemp -d); curl -fsSL -o "$T/x.zip" https://github.com/yonaskolb/XcodeGen/releases/download/2.44.1/xcodegen.zip && echo "a2e905fb68446e9bb4008cdfe2e13e3f176d0cbcca828b71770f8e53fca91b73  $T/x.zip" | shasum -a 256 -c >/dev/null || halt "XcodeGen liess sich nicht sauber laden."; unzip -q "$T/x.zip" -d "$T/x"; XG=$(find "$T/x" -path '*bin/xcodegen' | head -1); chmod +x "$XG"; else XG=xcodegen; fi
sag "Hole den Baustein für Grafik von Apple"; xcodebuild -downloadComponent MetalToolchain >/dev/null 2>&1 || true
sag "Baue JARVIS für dein iPhone, beim ersten Mal rund eine Viertelstunde"
KENN="ch.jarvis.$(echo "$TEAM" | tr 'A-Z' 'a-z')"; cp project.yml .projekt.yml; sed -i '' "s/ch\.jarvis\.infinity/$KENN/g" .projekt.yml; "$XG" -s .projekt.yml -q || halt "Das Projekt liess sich nicht erzeugen."
baue() { xcodebuild -skipPackagePluginValidation -skipMacroValidation -project JARVIS.xcodeproj -scheme JARVIS -configuration Release -destination "id=$UDID" -derivedDataPath .bau -allowProvisioningUpdates -allowProvisioningDeviceRegistration DEVELOPMENT_TEAM="$TEAM" build > bau.log 2>&1; }
baue; R=$?
# Ohne gekoppelte, angemeldete Uhr stellt Apple kein Profil für die Watch-App aus. Dann kommt JARVIS ohne sie aufs iPhone.
if [ $R -ne 0 ] && grep -qiE "watchOS|watchkitapp" <(grep "error:" bau.log); then sag "Die Apple Watch ist gerade nicht erreichbar. Ich baue nur für das iPhone"; sed -e 's/, { target: JARVISWatch }//' -e '/^  JARVISWatch:/,/^  JARVISTests:/{/^  JARVISTests:/!d;}' .projekt.yml > .ohne.yml; "$XG" -s .ohne.yml -q && baue; R=$?; rm -f .ohne.yml; fi;
if [ $R -ne 0 ] && grep -E "error:" bau.log | grep -qiE "mlx|bonsai|transformers|metal|package"; then sag "Das Bildmodell liess sich nicht bauen. Ich baue ohne Malen weiter"; sed -e '/BILD-ANFANG/,/BILD-ENDE/d' -e 's/, { target: BonsaiEngine }//' -e 's/ BILDMODELL//' .projekt.yml > .ohne.yml; "$XG" -s .ohne.yml -q && baue; R=$?; rm -f .ohne.yml; fi; rm -f .projekt.yml
if [ $R -ne 0 ]; then grep -E "error:" bau.log | sort -u | head -5; grep -q "Developer Mode" bau.log && halt "Schalte auf dem iPhone den Entwicklermodus ein: Einstellungen, Datenschutz & Sicherheit, Entwicklermodus. Danach startet es neu."; halt "Der Bau ist gescheitert. Schick mir die Datei bau.log, dann finde ich den Grund."; fi
sag "Installiere"; xcrun devicectl device install app --device "$UDID" .bau/Build/Products/Release-iphoneos/JARVIS.app >> bau.log 2>&1 || halt "Installieren ging nicht. Ist das iPhone entsperrt und der Entwicklermodus an?"
echo; echo "Fertig. Beim ersten Mal auf dem iPhone: Einstellungen, Allgemein, VPN und Geräteverwaltung, deine Apple-ID, Vertrauen."; echo "Gültig bis $(date -v+7d '+%d.%m.%Y'). Danach diese Datei nochmals doppelklicken."; read -r -p "Enter zum Schliessen" _
