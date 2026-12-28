import SwiftUI

/// Eine Seite über der Welt. Titel gross, Inhalt ruhig, Zeilen statt Kacheln.
struct Blatt: View {
    let seite: Kern.Seite; @Environment(\.dismiss) private var zu
    var body: some View {
        if seite == .kamera { KameraAnsicht() } else if seite == .fahren { FahrAnsicht() } else {
            NavigationStack { ScrollView { VStack(alignment: .leading, spacing: 0) { switch seite { case .tag: TagSeite(); case .akten: AktenSeite(); case .buch: BuchSeite(); case .radar: RadarSeite(); case .studio: StudioSeite(); case .post: PostSeite(); case .geld: GeldSeite(); case .agenten: AgentenSeite(); case .gedaechtnis: GedaechtnisSeite(); case .einrichten: EinrichtenSeite(); default: EmptyView() } }.padding(.horizontal, 24).padding(.bottom, 60).frame(maxWidth: 720, alignment: .leading) }.frame(maxWidth: .infinity).scrollDismissesKeyboard(.interactively).background(Color.black.opacity(0.35)).navigationTitle(seite.rawValue).toolbar { ToolbarItem(placement: .topBarTrailing) { Button { zu() } label: { Image(systemName: "xmark") }.accessibilityLabel("Schliessen").accessibilityIdentifier("schliessen") } } }
                .foregroundStyle(.white).presentationBackground(.ultraThinMaterial).presentationDragIndicator(.visible)
        }
    }
}
struct Ueber: View { let t: String; init(_ t: String) { self.t = t }; var body: some View { Text(t).font(.j(15)).foregroundStyle(Color.leise).padding(.top, 30).padding(.bottom, 8).accessibilityAddTraits(.isHeader) } }
struct Strich: View { var body: some View { Rectangle().fill(Color.linie).frame(height: 0.5) } }
struct Hinweis: View { let t: String; init(_ t: String) { self.t = t }; var body: some View { Text(t).font(.j(15)).foregroundStyle(Color.leise).fixedSize(horizontal: false, vertical: true).padding(.vertical, 10) } }
/// Lädt etwas vom Core und zeigt ehrlich, wenn es nicht geht
struct Geladen<I: View>: View {
    @Environment(Kern.self) private var kern; let hole: () async throws -> Wert; @ViewBuilder let inhalt: (Wert) -> I
    @State private var w: Wert?; @State private var fehler: String?
    var body: some View { Group { if !kern.angemeldet { VStack(alignment: .leading, spacing: 14) { Hinweis("Das ist persönlich. Dafür meldest du dich einmal mit Face ID an."); Button("Anmelden") { Task { await kern.anmelden() } }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)) } } else if let w { inhalt(w) } else if let fehler { VStack(alignment: .leading) { Hinweis(fehler); Button("Nochmals") { Task { await lade() } }.font(.j(17, .regular)).foregroundStyle(Color.glut) } } else { ProgressView().padding(.vertical, 30) } }.task(id: kern.angemeldet) { await lade() } }
    private func lade() async { guard kern.angemeldet else { return }; fehler = nil; do { let x = try await hole(); withAnimation(.smooth) { w = x } } catch is CancellationError {} catch Fehler.abgelaufen { kern.abmelden() } catch { fehler = error.localizedDescription } }
}

struct TagSeite: View {
    @Environment(Kern.self) private var kern; @State private var neu = ""; @State private var wann: Date?; @State private var morgen = false
    var body: some View {
        Ueber("Aufgaben"); if kern.offen.isEmpty { Hinweis("Nichts offen.") }
        ForEach(kern.offen) { a in HStack(alignment: .top, spacing: 14) { Button { withAnimation(.snappy) { kern.hake(a) } } label: { Image(systemName: "circle").font(.system(size: 23, weight: .light)) }.accessibilityLabel("Erledigt: \(a.text)"); VStack(alignment: .leading, spacing: 2) { Text(a.text).font(.j(18)); if let w = a.wann { Text("\(Lesart.tag(w)), \(Lesart.uhr(w))").font(.j(14)).foregroundStyle(w < .now ? .orange : Color.leise) } }; Spacer() }.padding(.vertical, 12).contextMenu { Button("Löschen", systemImage: "trash", role: .destructive) { kern.loesche(a) } }; Strich() }
        HStack { TextField("Neue Aufgabe", text: $neu).font(.j(18)).submitLabel(.done).onSubmit(lege).accessibilityIdentifier("neue-aufgabe"); Button { wann = wann == nil ? Calendar.current.date(byAdding: .hour, value: 1, to: .now) : nil } label: { Image(systemName: wann == nil ? "bell" : "bell.fill") }.accessibilityLabel("Erinnern") }.padding(.vertical, 14)
        if let w = wann { DatePicker("Erinnern", selection: .init(get: { w }, set: { wann = $0 }), in: Date()...).font(.j(16)) }
        Ueber("Plan"); Picker("Tag", selection: $morgen) { Text("Heute").tag(false); Text("Morgen").tag(true) }.pickerStyle(.segmented).padding(.bottom, 8)
        Geladen { try await kern.server.tu("plan", ["tag": .text(morgen ? "morgen" : "heute")]) } inhalt: { PlanBild(d: $0) }.id(morgen); KalenderZeile()
    }
    private func lege() { let t = neu.trimmingCharacters(in: .whitespaces); guard !t.isEmpty else { return }; kern.neueAufgabe(t, wann.map { $0.timeIntervalSince1970 * 1000 }); if wann != nil { Task { _ = await Erinnerung.erlaube() } }; neu = ""; wann = nil }
}
struct PostSeite: View {
    @Environment(Kern.self) private var kern; @State private var offen: Wert?
    var body: some View { Geladen { try await kern.server.tu("post", frist: 40) } inhalt: { d in
        if d.nicht_verbunden.b { Hinweis("Es ist noch kein Postfach verbunden. Das richtest du einmal in JARVIS im Browser unter Einrichten ein, danach erscheint es hier.") }
        let W = d.mails.l.filter { $0.neu.b && !$0.rundmail.b }, R = d.mails.l.filter { !($0.neu.b && !$0.rundmail.b) }; if W.isEmpty, !d.nicht_verbunden.b { Hinweis("Nichts Neues, das dich braucht.") }
        ForEach(Array((W + R).enumerated()), id: \.offset) { i, m in if i == W.count, !R.isEmpty { Ueber("Gelesen und Werbung") }; Button { offen = m } label: { VStack(alignment: .leading, spacing: 3) { HStack { Text(m.von.s).font(.j(18, i < W.count ? .medium : .light)).lineLimit(1); Spacer(); if let t = m.am.n { Text(Lesart.tag(Date(timeIntervalSince1970: t / 1000))).font(.j(13)).foregroundStyle(Color.leise) } }; Text(m.betreff.s).font(.j(16)).foregroundStyle(i < W.count ? .white : Color.leise).lineLimit(2).multilineTextAlignment(.leading) }.padding(.vertical, 13).contentShape(.rect) }; Strich() }
        Hinweis("Beim Lesen bleibt jede Mail ungelesen. Senden und löschen kann JARVIS nicht.")
    }.privacySensitive().sheet(item: Binding(get: { offen.map(M.init) }, set: { offen = $0?.w })) { m in NavigationStack { ScrollView { Geladen { try await kern.server.tu("post", ["konto": m.w.konto, "uid": m.w.uid], frist: 40) } inhalt: { v in VStack(alignment: .leading, spacing: 16) { Text(v.betreff.s).font(.j(24)); Text(v.von.s).font(.j(15)).foregroundStyle(Color.leise); KopfZeile(text: v.text.s, von: v.von.s); Text(v.text.s).font(.j(17)).textSelection(.enabled).lineSpacing(4); if v.anhaenge.da { Text("Angehängt: " + v.anhaenge.l.map(\.s).joined(separator: ", ")).font(.j(14)).foregroundStyle(Color.leise) }; Button("Vorlesen") { Task { await kern.sprich("\(v.von.s) schreibt: " + String(v.text.s.prefix(1500)), privat: true) } }.buttonStyle(.glassProminent).foregroundStyle(.black) } }.padding(24) } }.foregroundStyle(.white).presentationBackground(.ultraThinMaterial) } }
    private struct M: Identifiable { let w: Wert; var id: String { w.konto.s + w.uid.s } }
}
/// Zusammenfassen und Antwort entwerfen, ohne dass die Mail das iPhone verlässt
struct KopfZeile: View {
    let text: String, von: String; @State private var kurz = ""; @State private var entwurf = ""; @State private var laeuft = false; @State private var fehler: String?
    var body: some View { if text.count > 80 { VStack(alignment: .leading, spacing: 12) {
        if !kurz.isEmpty { Text(kurz).font(.j(20)).lineSpacing(4) }; if !entwurf.isEmpty { TextField("Entwurf", text: $entwurf, axis: .vertical).font(.j(17)).lineLimit(4...16); ShareLink(item: entwurf) { Text("Entwurf teilen").font(.j(16)) } }
        if let f = fehler ?? Denker.fehlt { Hinweis(f) } else { HStack(spacing: 18) { Button(laeuft ? "Denke …" : "Kurz gesagt") { los { kurz = try await Denker.denke(.zusammenfassen, text) } }; Button("Antwort entwerfen") { los { entwurf = try await Denker.denke(.antworten(""), "Von: \(von)\n" + text) } } }.font(.j(16)).tint(.glut).disabled(laeuft); Hinweis("Rechnet auf deinem iPhone. Die Mail verlässt es dabei nicht.") }
    }.padding(.vertical, 6) } }
    private func los(_ f: @escaping () async throws -> Void) { laeuft = true; fehler = nil; Task { do { try await f() } catch { fehler = error.localizedDescription }; laeuft = false } }
}
/// Ein Tipp, dann kennt JARVIS die Termine aus allen Kalendern des iPhones
struct KalenderZeile: View {
    @Environment(Kern.self) private var kern; @State private var satz: String?; @State private var laeuft = false
    var body: some View { if kern.angemeldet { if !Kalenderblick.an || !Kalenderblick.darf || satz != nil { VStack(alignment: .leading, spacing: 8) { if let satz { Hinweis(satz) } else { Button(laeuft ? "Verbinde …" : "Kalender dieses iPhones verbinden") { laeuft = true; Task { do { let n = try await Kalenderblick.verbinde(kern.server); satz = "\(n) Termine der nächsten zwei Wochen gelesen."; Haptik.fertig() } catch { satz = error.localizedDescription }; laeuft = false } }.font(.j(17)).tint(.glut).disabled(laeuft).accessibilityIdentifier("kalender-verbinden"); Hinweis("Alle Kalender, auch Google und Outlook. Ohne Passwort, nur lesen.") } }.padding(.vertical, 8) } } }
}
struct GeldSeite: View {
    @Environment(Kern.self) private var kern
    var body: some View { Geladen { let r = try await kern.denke("Zeig mir meine Finanzen", still: true); let k = kern.karten.first { $0.art == "bild" }?.d ?? .nichts; kern.leere(); return .objekt(["text": .text(r.text), "karte": k]) } inhalt: { d in Text(d.text.s).font(.j(21)).lineSpacing(4).padding(.vertical, 12).privacySensitive(); if d.karte.da { ZahlenBild(d: d.karte).padding(.top, 10) }; Hinweis("Neue Beträge sagst du mir einfach, zum Beispiel: «Trag 120 Franken Handyabo als Fixkosten ein.» Zahlen und überweisen kann ich nicht.") } }
}
struct AgentenSeite: View {
    @Environment(Kern.self) private var kern
    var body: some View { Geladen { async let a = kern.server.tu("bericht", ["gelesen": .wahr(true)]), b = kern.server.tu("leitung", frist: 40), e = try? kern.server.tu("eigen"), w = try? kern.server.tu("strategie"), v = try? kern.server.tu("zielvorschlag"); return .objekt(["bericht": try await a, "leitung": try await b, "eigen": await e ?? .nichts, "wege": await w?.strategien ?? .nichts, "vorschlag": await v?.vorschlaege ?? .nichts]) } inhalt: { d in
        Text(d.bericht.text.s).font(.j(21)).lineSpacing(4).padding(.vertical, 12); let B = d.leitung.befunde.l.sorted { ($0.prio.n ?? 0) > ($1.prio.n ?? 0) }; Ueber(B.isEmpty ? "Nichts braucht dich" : "Was dich braucht"); ForEach(Array(B.prefix(20).enumerated()), id: \.offset) { _, b in BefundZeile(b: b); Strich() }
        if d.eigen.arbeiten.da { Ueber("Selbst erledigt"); if d.eigen.ergebnisse.l.isEmpty { Hinweis("Die ersten Arbeiten laufen an. Hier steht nur, was fertig und geprüft ist.") }; ForEach(Array(d.eigen.ergebnisse.l.prefix(8).enumerated()), id: \.offset) { _, x in Erledigt(x: x, faelle: d.eigen.faelle.l, salons: d.eigen.salons.l); Strich() } }
        if d.vorschlag.l.contains(where: { $0.ziel.da }) { Ueber("Ziele, die ich dir vorschlage"); ForEach(Array(d.vorschlag.l.filter { $0.ziel.da }.enumerated()), id: \.offset) { _, v in ZielVorschlag(v: v); Strich() } }
        if !d.wege.l.isEmpty { Ueber("Wege zu deinen Zielen"); ForEach(Array(d.wege.l.enumerated()), id: \.offset) { _, g in ZielWege(g: g); Strich() } }
        let Z = d.leitung.ziele.l.filter { $0.soll.n != nil && $0.status.s == "aktiv" }; if !Z.isEmpty { Ueber("Ziele"); ForEach(Array(Z.enumerated()), id: \.offset) { _, z in ZielZeile(z: z); Strich() } }
        Ueber("Prüfer"); ForEach(Array(d.leitung.pruefer.l.enumerated()), id: \.offset) { _, p in VStack(alignment: .leading, spacing: 2) { Text(p["n"].s).font(.j(17, .regular)); Text(p.rolle.s).font(.j(14)).foregroundStyle(Color.leise) }.padding(.vertical, 10); Strich() } } }
}
/// Eine selbst erledigte Arbeit: Ergebnis, Prüfung, was daraus folgt
struct Erledigt: View { let x: Wert; var faelle: [Wert] = []; var salons: [Wert] = []
    var body: some View { DisclosureGroup { VStack(alignment: .leading, spacing: 10) { Text(x.text.s).font(.j(16)).lineSpacing(3); ForEach(Array(x.punkte.l.enumerated()), id: \.offset) { _, p in VStack(alignment: .leading, spacing: 2) { Text(p["n"].s).font(.j(16, .regular)); Text(p.x.s).font(.j(14)).foregroundStyle(Color.leise); if p.angebot.da { let k = "kunde:\(x.id.s):\(p["n"].s)"; Angebotsfall(p: p, schluessel: k, fall: Fall.suche(faelle, k)) }; if p.salon.da, let s = salons.first(where: { $0.id.s == p.salon.s }) { Salonfall(s: s, fall: Fall.suche(faelle, "salon:\(p.salon.s)")) } } }; if x.tipp.da { Text(x.tipp.s).font(.j(15)) }; Text("Geprüft: \(x.pruefung.s).").font(.j(14)).foregroundStyle(Color.leise) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) } label: { VStack(alignment: .leading, spacing: 3) { Text(x.titel.s).font(.j(18, .regular)).multilineTextAlignment(.leading); if let a = x.am.n { Text(Lesart.tag(Date(timeIntervalSince1970: a / 1000))).font(.j(13)).foregroundStyle(Color.leise) } } }.tint(.glut).padding(.vertical, 10) }
}
struct ZielZeile: View { let z: Wert
    private func zahl(_ w: Wert) -> String { (w.n ?? 0).formatted(.number.precision(.fractionLength(0...1)).locale(Locale(identifier: "de_CH"))) }
    private var satz: String { let k = z.kurs, e = z.einheit.da ? " " + z.einheit.s : ""; let stand = k.ist.n != nil ? "\(zahl(k.ist)) von \(zahl(z.soll))\(e)" : "noch nicht gemessen"; return switch k.lage.s { case "zurück": "\(stand). Geht nicht auf, nötig wären \(zahl(k.noetig_monat))\(e) im Monat."; case "auf Kurs": "\(stand). Auf Kurs."; case "erreicht": "\(stand). Erreicht."; case "verpasst": "\(stand). Frist vorbei."; default: "\(stand). Für eine Prognose zu früh." } }
    var body: some View { VStack(alignment: .leading, spacing: 8) { Text(z.titel.s).font(.j(18, .regular)); GeometryReader { g in Rectangle().fill(Color.linie).overlay(alignment: .leading) { Rectangle().fill(Color.glut).frame(width: g.size.width * CGFloat(z.kurs.anteil.n ?? 0)) } }.frame(height: 3); Text(satz).font(.j(15)).foregroundStyle(Color.leise) }.padding(.vertical, 12).accessibilityElement(children: .combine).privacySensitive() }
}
struct FreigabeBlatt: View { @Environment(Kern.self) private var kern; let f: Freigabe
    var body: some View { VStack(alignment: .leading, spacing: 14) { Text("JARVIS möchte bei \(f.dienst)").font(.j(15)).foregroundStyle(Color.leise); Text(f.werkzeug).font(.j(28)); ScrollView { VStack(alignment: .leading, spacing: 6) { ForEach(f.angaben, id: \.self) { Text($0).font(.j(17)).textSelection(.enabled) } }.frame(maxWidth: .infinity, alignment: .leading) }; if f.zerstoert { Text("Das kann etwas löschen oder überschreiben.").font(.j(15)).foregroundStyle(.orange) }; if f.heikel { Text("Darin steckt etwas Persönliches.").font(.j(15)).foregroundStyle(.orange) }; HStack { Button("Nein") { Task { await kern.entscheide(f, false) } }.buttonStyle(.glass); Spacer(); Button("Ja, ausführen") { Task { await kern.entscheide(f, true) } }.buttonStyle(.glassProminent).foregroundStyle(.black).accessibilityIdentifier("freigeben") }.font(.j(17, .medium)); Text("Dein Ja gilt nur für diesen einen Aufruf.").font(.j(14)).foregroundStyle(Color.leise) }.padding(24).foregroundStyle(.white) }
}
struct BefundZeile: View { @Environment(Kern.self) private var kern; let b: Wert; @State private var weg = false
    var body: some View { HStack(alignment: .top) { VStack(alignment: .leading, spacing: 4) { Text(b.titel.s).font(.j(18, .regular)); if b.text.da { Text(b.text.s).font(.j(15)).foregroundStyle(Color.leise) }; if b.quelle.da { Text(b.quelle.s).font(.j(13)).foregroundStyle(Color.leise) } }; Spacer(); Button { weg = true; Haptik.fertig(); Task { _ = try? await kern.server.tu("befund", ["id": b.id, "status": .text("erledigt")]) } } label: { Image(systemName: weg ? "checkmark.circle.fill" : "circle").font(.system(size: 23, weight: .light)) }.accessibilityLabel("Erledigt") }.padding(.vertical, 12).opacity(weg ? 0.4 : 1) }
}
struct GedaechtnisSeite: View {
    @Environment(Kern.self) private var kern; @State private var neu = ""
    var body: some View {
        TextField("Merk dir …", text: $neu, axis: .vertical).font(.j(19)).submitLabel(.done).onSubmit { kern.merkeDir(neu.trimmingCharacters(in: .whitespacesAndNewlines)); neu = "" }.padding(.vertical, 16).accessibilityIdentifier("merken"); Strich(); if kern.merksaetze.isEmpty { Hinweis("Noch nichts gemerkt.") }
        ForEach(kern.merksaetze) { m in VStack(alignment: .leading, spacing: 3) { Text(m.text).font(.j(18)); Text(Lesart.tag(Date(timeIntervalSince1970: m.am / 1000))).font(.j(13)).foregroundStyle(Color.leise) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 12).contextMenu { Button("Vergessen", systemImage: "trash", role: .destructive) { withAnimation { kern.vergiss(m) } } }; Strich() }.privacySensitive()
        Hinweis(kern.angemeldet ? "Verschlüsselt abgeglichen mit deinen anderen Geräten." : "Liegt nur auf diesem iPhone. Nach der Anmeldung ist es auf all deinen Geräten.")
    }
}
struct EinrichtenSeite: View {
    @Environment(Kern.self) private var kern; @State private var hinweis = ""
    var body: some View {
        Ueber("Anmeldung"); if kern.angemeldet { Hinweis("Angemeldet. Dein Passkey und Face ID schützen den Zugang."); Button("Auf diesem iPhone abmelden") { kern.abmelden() }.font(.j(17, .regular)).foregroundStyle(Color.glut).padding(.vertical, 8) } else { Hinweis("Einmal mit deinem Passkey und Face ID. Danach kennt dieses iPhone dein Gedächtnis, deine Termine und deine Agenten."); Button("Mit Face ID anmelden") { Task { await kern.anmelden() } }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)).accessibilityIdentifier("anmelden") }
        if let m = kern.meldung { Hinweis(m) }
        Ueber("Schutz und Stimme"); Toggle("Beim Öffnen Face ID verlangen", isOn: Binding(get: { kern.sperre }, set: { kern.sperre = $0; hinweis = $0 ? "" : " " })).font(.j(17)).padding(.vertical, 8); Toggle("Geschriebene Fragen laut beantworten", isOn: Binding(get: { kern.vorlesen }, set: { kern.vorlesen = $0; hinweis += " " })).font(.j(17)).padding(.vertical, 8); Hinweis("Charon spricht über Google. Vertrauliches wie Finanzen, Post und Termine spricht dein iPhone selbst.")
        Ueber("Sprachen"); OhrTeil()
        Ueber("Erlaubnisse"); erlaubnis("Mitteilungen", "Für Erinnerungen und wichtige Funde der Agenten") { _ = await Erinnerung.erlaube() }; erlaubnis("Standort", "Ungefähr und nur, solange du JARVIS benutzt") { kern.wo.erlaube() }
        Hinweis("Echte Push-Mitteilungen vom Server erlaubt Apple nur mit bezahltem Entwicklerkonto. Ohne sieht JARVIS im Hintergrund von Zeit zu Zeit selbst nach.")
        Ueber("Über"); Hinweis("Kurmancî: omniASR von Meta, Apache 2.0. JARVIS \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""). Karten: Apple. Planeten: NASA. Schrift: Geologica (OFL). Bilder: Bonsai Image 4B von PrismML auf Basis von FLUX.2 klein von Black Forest Labs und Qwen3 von Alibaba, Umsetzung für iPhone von Duration AI, alle Apache 2.0; MLX von Apple, MIT.")
    }
    private func erlaubnis(_ t: String, _ x: String, _ tu: @escaping () async -> Void) -> some View { Button { Task { await tu() } } label: { VStack(alignment: .leading, spacing: 2) { Text(t).font(.j(18)); Text(x).font(.j(14)).foregroundStyle(Color.leise) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 11).contentShape(.rect) } }
}
struct EntwurfAnsicht: View {
    @Environment(Kern.self) private var kern; @Environment(\.dismiss) private var zu; @State var entwurf: Entwurf; @State private var fehler = ""
    var body: some View { NavigationStack { VStack(alignment: .leading, spacing: 14) { Text("An \(entwurf.an)").font(.j(15)).foregroundStyle(Color.leise); TextField("Betreff", text: $entwurf.betreff).font(.j(20, .regular)); Strich(); TextEditor(text: $entwurf.text).font(.j(17)).scrollContentBackground(.hidden); if !fehler.isEmpty { Text(fehler).font(.j(14)).foregroundStyle(.orange) }; Button("In meine Entwürfe legen") { Task { do { _ = try await kern.server.tu("mail-entwurf", entwurf.d.o.merging(["betreff": .text(entwurf.betreff), "text": .text(entwurf.text)]) { _, b in b }, frist: 40); Haptik.fertig(); zu() } catch { fehler = error.localizedDescription } } }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)); Text("Gesendet wird nichts. Das machst du selbst in deiner Mail-App.").font(.j(14)).foregroundStyle(Color.leise) }.padding(24).navigationTitle("Entwurf").navigationBarTitleDisplayMode(.inline) }.foregroundStyle(.white).presentationBackground(.ultraThinMaterial) }
}
