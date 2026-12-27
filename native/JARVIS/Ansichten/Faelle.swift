import SwiftUI

/// Ein Text zum Ändern und Weitergeben. Gesendet wird nichts von selbst.
struct Schreiben: View { let titel: String; @State var text: String
    var body: some View { VStack(alignment: .leading, spacing: 10) { TextEditor(text: $text).font(.j(16)).scrollContentBackground(.hidden).frame(minHeight: 120, idealHeight: CGFloat(min(420, 60 + text.split(separator: "\n", omittingEmptySubsequences: false).count * 24))).fixedSize(horizontal: false, vertical: true).padding(12).background(.black.opacity(0.4), in: .rect(cornerRadius: 14)).accessibilityLabel(titel); ShareLink(item: text, subject: Text(titel)) { Text("Teilen") }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(16, .medium)) } }
}
/// Fälle: Der Boss sagt, was geschehen ist. Nachfassen, nachprüfen und ablegen läuft auf dem Server, auch bei ausgeschaltetem iPhone.
struct Fall: Equatable {
    let schluessel, art, name: String; let stand: String; let naechstes: String
    /// Rein, unit-getestet
    static func suche(_ L: [Wert], _ k: String) -> Fall? { L.first { $0.schluessel.s == k }.map { .init(schluessel: k, art: $0.art.s, name: $0.name.s, stand: $0.stand.s, naechstes: $0.naechstes.text.s) } }
    static func satz(_ f: Fall?) -> String { guard let f else { return "" }; if !f.naechstes.isEmpty { return f.naechstes }; return ["kontaktiert": "Überbracht. Ich melde mich, wenn keine Antwort kommt.", "gewonnen": "Gewonnen. Der Auftrag steht bei NEXORA.", "abgesagt": "Abgelegt.", "gemeldet": "Gemeldet. Ich prüfe jede Woche nach, ob es übernommen wurde.", "uebernommen": "Übernommen, an der Karte nachgeprüft."][f.stand] ?? "" }
}
struct Angebotsfall: View { @Environment(Kern.self) private var kern; let p: Wert; let schluessel: String; @State var fall: Fall?; @State private var fehler: String?
    private func setze(_ s: String) async { do { let r = try await kern.server.tu("eigen", ["fall": .objekt(s == "nachgefasst" ? ["schluessel": .text(schluessel), "tun": .text(s)] : ["schluessel": .text(schluessel), "art": .text("kunde"), "name": p["n"], "stand": .text(s)])]); fall = Fall.suche([r.fall], schluessel); Haptik.fertig(); fehler = nil } catch { fehler = error.localizedDescription } }
    var body: some View { DisclosureGroup { VStack(alignment: .leading, spacing: 12) {
        ForEach(Array(p.bedarf.l.enumerated()), id: \.offset) { _, b in VStack(alignment: .leading, spacing: 2) { Text(b.was.s).font(.j(16, .regular)); Text("\(b.warum.s). Beleg: \(b.beleg.s).").font(.j(14)).foregroundStyle(Color.leise) } }
        Schreiben(titel: "Angebot für \(p["n"].s)", text: p.angebot.s); if let fall { Text(Fall.satz(fall)).font(.j(15)).foregroundStyle(Color.leise) }
        HStack(spacing: 18) { switch fall?.stand ?? "offen" { case "gewonnen", "abgesagt": EmptyView()
            case "kontaktiert": knopf("Gewonnen", "gewonnen"); if !(fall?.naechstes ?? "").isEmpty { knopf("Ich habe nachgefasst", "nachgefasst") }; knopf("Abgesagt", "abgesagt")
            default: knopf("Ich habe es überbracht", "kontaktiert"); knopf("Passt nicht", "abgesagt") } }
        if let fehler { Hinweis(fehler) } }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) } label: { Text("Bedarf und Angebot").font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44) }.tint(.glut) }
    private func knopf(_ t: String, _ s: String) -> some View { Button(t) { Task { await setze(s) } }.font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44) }
}
/// Ein Salon auf der öffentlichen Karte: einmal sagen, was stimmt. Danach liegt jede Korrektur fertig da.
struct Salonfall: View { @Environment(Kern.self) private var kern; @State var s: Wert; @State var fall: Fall?; @State private var zeiten = ""; @State private var telefon = ""; @State private var webseite = ""; @State private var fehler: String?
    private func merke() async { do { s = try await kern.server.tu("eigen", ["salon": s.id, "angaben": .objekt(["zeiten": .text(zeiten), "telefon": .text(telefon), "webseite": .text(webseite)])]); Haptik.fertig(); fehler = nil } catch { fehler = error.localizedDescription } }
    private func gemeldet() async { do { let k = "salon:\(s.id.s)", r = try await kern.server.tu("eigen", ["fall": .objekt(["schluessel": .text(k), "art": .text("salon"), "name": s.name, "stand": .text("gemeldet")])]); fall = Fall.suche([r.fall], k); Haptik.fertig() } catch { fehler = error.localizedDescription } }
    var body: some View { DisclosureGroup { VStack(alignment: .leading, spacing: 12) {
        ForEach(Array(s.abweichungen.l.filter { $0.art.s == "falsch" }.enumerated()), id: \.offset) { _, a in Text("\(a.was.s): auf der Karte steht «\(a.ist.s)», richtig ist «\(a.soll.s)».").font(.j(15)).foregroundStyle(.orange) }
        TextField("Öffnungszeiten, Di-Fr 9-18.30, Sa 8-16", text: $zeiten); Strich(); TextField("Telefon", text: $telefon).keyboardType(.phonePad); Strich(); TextField("Webseite", text: $webseite).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled(); Strich()
        Button("Merken und Korrektur vorbereiten") { Task { await merke() } }.font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44)
        if s.hinweis.da { Hinweis("Dieser Text kommt als Hinweis auf OpenStreetMap, öffentlich und ohne deinen Namen. Google Maps gehört nicht dazu."); Schreiben(titel: "Korrektur \(s.name.s)", text: s.hinweis.s).id(s.hinweis.s); if let u = URL(string: s.karte.s) { Link("Karte an dieser Stelle öffnen", destination: u).font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44) }; if fall == nil { Button("Ich habe es gemeldet") { Task { await gemeldet() } }.font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44) } }
        if let fall { Text(Fall.satz(fall)).font(.j(15)).foregroundStyle(Color.leise) }; if let fehler { Hinweis(fehler) } }.font(.j(17)).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) } label: { Text(s.hinweis.da ? "Korrektur ist bereit" : "Was stimmt hier?").font(.j(16, .medium)).foregroundStyle(Color.glut).frame(minHeight: 44) }.tint(.glut).onAppear { zeiten = s.angaben.zeiten.s; telefon = s.angaben.telefon.s; webseite = s.angaben.webseite.s } }
}
/// Akten, das Ganze: was die Verträge im Jahr kosten und was nicht zusammenpasst
struct AktenGanzes: View { @Environment(Kern.self) private var kern; let mappe: String; let oeffne: (Int) -> Void; @State private var A: Wert = .nichts
    /// Rein, unit-getestet: Hinweise ohne Mappe stehen nur bei «Alle»
    nonisolated static func filter(_ L: [Wert], _ mappe: String) -> [Wert] { L.filter { mappe == "Alle" || $0.mappe.s == mappe } }
    var body: some View { let H = Self.filter(A.hinweise.l, mappe), K = Self.filter(A.kosten.l, mappe), M = Self.filter(A.mappen.l, mappe), hoch = K.compactMap(\.jahr.n).max() ?? 1; VStack(alignment: .leading, spacing: 0) {
        if !H.isEmpty { Ueber("Zusammenhänge"); ForEach(Array(H.enumerated()), id: \.offset) { _, h in Button { if let i = h.zu.n { oeffne(Int(i)) } } label: { Text(h.text.s).font(.j(17)).foregroundStyle((h.prio.n ?? 0) >= 7 ? .orange : .white).multilineTextAlignment(.leading).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading) }.disabled(h.zu.n == nil); Strich() } }
        if !K.isEmpty { Ueber("Läuft jedes Jahr"); ForEach(Array(M.filter { ($0.jahr.n ?? 0) > 0 }.enumerated()), id: \.offset) { _, m in HStack(alignment: .firstTextBaseline) { Text(Lesart.chf(m.jahr.n ?? 0)).font(.j(28)).monospacedDigit(); Text(m.mappe.s).font(.j(15)).foregroundStyle(Color.leise) }.padding(.vertical, 6) }
            ForEach(Array(K.prefix(8).enumerated()), id: \.offset) { _, k in VStack(alignment: .leading, spacing: 6) { HStack(alignment: .firstTextBaseline) { VStack(alignment: .leading, spacing: 2) { Text(k.name.s).font(.j(17, .regular)); Text([mappe == "Alle" ? k.mappe.s : "", k.quelle.s].filter { !$0.isEmpty }.joined(separator: ", ")).font(.j(14)).foregroundStyle(Color.leise) }; Spacer(); Text(Lesart.chf(k.jahr.n ?? 0)).font(.j(16)).monospacedDigit() }; GeometryReader { g in Rectangle().fill(Color.glut.opacity(0.75)).frame(width: g.size.width * CGFloat((k.jahr.n ?? 0) / hoch)) }.frame(height: 2) }.padding(.vertical, 9).accessibilityElement(children: .combine) } }
        ForEach(Array(M.filter { ($0.bald.n ?? 0) > 0 }.enumerated()), id: \.offset) { _, m in Hinweis("\(m.mappe.s): In den nächsten 30 Tagen sind \(Lesart.chf(m.bald.n ?? 0)) zu bezahlen.") } }.privacySensitive().task { A = (try? await kern.server.tu("akte", ["tun": .text("archiv")])) ?? .nichts } }
}

/// Wege zu einem Ziel: was läuft, was wirkt, was am Boss hängt. Stoppen genügt, erklären muss er nichts.
struct ZielWege: View {
    let g: Wert; @Environment(Kern.self) private var kern; @State private var aus: Set<String> = []
    static func wort(_ s: String) -> String { ["laeuft": "läuft", "wirkt": "wirkt", "leer": "brachte nichts", "wartet": "wartet auf dich", "unklar": "nicht messbar", "aus": "von dir gestoppt"][s] ?? s }
    var body: some View { DisclosureGroup { VStack(alignment: .leading, spacing: 14) {
        ForEach(Array(g.wege.l.filter { $0.stand.s != "bereit" }.enumerated()), id: \.offset) { _, w in let weg = aus.contains(w.id.s) || w.stand.s == "aus"; HStack(alignment: .top) { VStack(alignment: .leading, spacing: 3) { Text(w.titel.s).font(.j(17)); Text("\(w.rolle.s), \(Self.wort(weg ? "aus" : w.stand.s))\(w.grund.da && !weg ? ". \(w.grund.s)" : "")").font(.j(15)).foregroundStyle(w.stand.s == "wartet" ? Color.glut : Color.leise) }; Spacer(minLength: 12); Button(weg ? "Erlauben" : "Stoppen") { Task { if (try? await kern.server.tu("strategie", ["ziel": g.ziel, "weg": w.id, "an": .wahr(weg)])) != nil { if weg { aus.remove(w.id.s) } else { aus.insert(w.id.s) }; Haptik.fertig() } } }.font(.j(15)).foregroundStyle(Color.leise).frame(minHeight: 44) } }
        ForEach(Array(g.log.l.prefix(5).enumerated()), id: \.offset) { _, l in Text("\(l.rolle.s): \(l.text.s)").font(.j(15)).foregroundStyle(Color.leise).lineSpacing(2) }
    }.padding(.vertical, 10) } label: { VStack(alignment: .leading, spacing: 3) { Text(g.titel.s).font(.j(19)).foregroundStyle(.white); Text(g.stand.s == "erreicht" ? "erreicht" : "\(g.wege.l.filter { $0.stand.s == "laeuft" }.count) Wege laufen").font(.j(15)).foregroundStyle(Color.leise) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 8) }.tint(Color.leise) }
}

/// Ein vorbereitetes Ziel: ein Tipp aktiviert es, danach beginnt die Arbeit auf dem Server
struct ZielVorschlag: View {
    let v: Wert; @Environment(Kern.self) private var kern; @State private var stand = ""; @State private var laeuft = false
    static func tag(_ s: String) -> String { let t = s.split(separator: "-").compactMap { Int($0) }; return t.count == 3 ? "\(t[2]).\(t[1]).\(t[0])" : s }
    private func antwort(_ ja: Bool) { laeuft = true; Task { do { let r = try await kern.server.tu("zielvorschlag", ["k": v.k, "ja": .wahr(ja)], frist: 58); let n = Int(r.begonnen.n ?? 0); stand = ja ? (n > 0 ? "Aktiv. \(n) \(n == 1 ? "Arbeit hat" : "Arbeiten haben") begonnen." : "Aktiv.") : "Gut, ich frage nicht mehr danach."; Haptik.fertig() } catch { stand = "Das hat nicht geklappt. Versuch es bitte noch einmal." }; laeuft = false } }
    var body: some View { VStack(alignment: .leading, spacing: 6) {
        Text(v.ziel.titel.s).font(.j(19)).foregroundStyle(.white); Text("bis \(Self.tag(v.ziel.frist.s))").font(.j(15)).foregroundStyle(Color.leise); Text(v.warum.s).font(.j(16)).lineSpacing(3); if v.fehlt.da { Text(v.fehlt.s).font(.j(15)).foregroundStyle(Color.leise).lineSpacing(3) }
        if !stand.isEmpty { Text(stand).font(.j(16)).foregroundStyle(Color.glut) }
        if stand.isEmpty || stand.hasPrefix("Das hat") { HStack(spacing: 26) { Button("Aktivieren") { antwort(true) }.font(.j(17, .medium)).foregroundStyle(Color.glut).accessibilityIdentifier("ziel-ja"); Button("Nicht für mich") { antwort(false) }.font(.j(17)).foregroundStyle(Color.leise) }.frame(minHeight: 44).disabled(laeuft).opacity(laeuft ? 0.4 : 1) }
    }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 12) }
}
