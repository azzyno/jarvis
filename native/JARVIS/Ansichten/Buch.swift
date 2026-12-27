import SwiftUI
import UniformTypeIdentifiers

/// Das Buch: Der Server rechnet und formuliert, hier wird es gezeigt. Dieselbe Auswertung wie im Browser.
struct BuchSeite: View {
    @Environment(Kern.self) private var kern; @State private var thema = "geld"; @State private var waehlt = false; @State private var gabe: Gabe?; @State private var meldung: String?; @State private var runde = 0
    struct Gabe: Identifiable { let id = UUID(); let name, inhalt: String; let v: Wert }
    private let themen = [("geld", "Geld"), ("salons", "Salons"), ("nexora", "NEXORA"), ("musik", "Musik"), ("marketing", "Reichweite"), ("auto", "Auto"), ("versicherungen", "Verträge"), ("schulden", "Schulden"), ("steuern", "Steuern")]
    var body: some View {
        Reiter(L: themen, wahl: $thema)
        Geladen { try await kern.server.tu("buch", ["tun": .text("auswertung"), "thema": .text(thema)]) } inhalt: { d in let s = d.sicht; if s.fehlt.da { Text("Dazu weiss ich noch nichts.").font(.j(30)).padding(.vertical, 20); Hinweis("Mir fehlt: " + s.fehlt.s) } else { Text(s.satz.s).font(.j(30)).lineSpacing(3).padding(.vertical, 20).fixedSize(horizontal: false, vertical: true); ForEach(Array(s["A"].l.enumerated()), id: \.offset) { _, a in Abschnitt(a: a) } } }.id("\(thema)\(runde)").privacySensitive()
        if kern.angemeldet { Button { waehlt = true } label: { VStack(alignment: .leading, spacing: 4) { Text("Datei geben").font(.j(24)).foregroundStyle(Color.glut); Text("Kontoauszug, Abrechnung, Einsatzplan. Ich erkenne selbst, was es ist.").font(.j(15)).foregroundStyle(Color.leise).multilineTextAlignment(.leading) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 20).contentShape(.rect) }.accessibilityIdentifier("datei-geben").fileImporter(isPresented: $waehlt, allowedContentTypes: [.commaSeparatedText, .plainText, .xml, .tabSeparatedText]) { r in if case .success(let u) = r { Task { await nimm(u) } } } }
        if let meldung { Hinweis(meldung) }
        Color.clear.frame(height: 1).sheet(item: $gabe) { g in VStack(alignment: .leading, spacing: 12) { Text("\(g.v.titel.s): \(Int(g.v.anzahl.n ?? 0)) Einträge").font(.j(26)); if (g.v.schon_da.n ?? 0) > 0 { Text("\(g.v.schon_da.s) kenne ich schon, die lasse ich aus.").font(.j(15)).foregroundStyle(Color.leise) }; ScrollView { VStack(alignment: .leading, spacing: 10) { ForEach(Array(g.v.beispiele.l.enumerated()), id: \.offset) { _, b in Text(b.o.filter { $0.value.da }.sorted { $0.key < $1.key }.map { "\($0.key): \($0.value.klar)" }.joined(separator: "\n")).font(.j(15)).frame(maxWidth: .infinity, alignment: .leading); Strich() } } }; HStack { Button("Nein") { gabe = nil }.buttonStyle(.glass); Spacer(); Button("Übernehmen") { Task { do { let r = try await kern.server.tu("buch", ["tun": .text("uebernimm"), "name": .text(g.name), "inhalt": .text(g.inhalt)], frist: 60); meldung = "\(r.neu.s) neu gespeichert."; gabe = nil; runde += 1; Haptik.fertig() } catch { meldung = error.localizedDescription; gabe = nil } } }.buttonStyle(.glassProminent).foregroundStyle(.black) }.font(.j(17, .medium)) }.padding(24).foregroundStyle(.white).presentationDetents([.medium, .large]).presentationBackground(.ultraThinMaterial).privacySensitive() }
    }
    private func nimm(_ u: URL) async { let darf = u.startAccessingSecurityScopedResource(); defer { if darf { u.stopAccessingSecurityScopedResource() } }; guard let d = try? Data(contentsOf: u), d.count < 6_000_000, let t = Self.text(d) else { meldung = "Diese Datei kann ich nicht lesen."; return }; do { let v = try await kern.server.tu("buch", ["tun": .text("vorschau"), "name": .text(u.lastPathComponent), "inhalt": .text(t)], frist: 40); gabe = Gabe(name: u.lastPathComponent, inhalt: t, v: v); meldung = nil } catch { meldung = error.localizedDescription } }
    /// Banken liefern mal so, mal so. Rein, unit-getestet.
    nonisolated static func text(_ d: Data) -> String? { String(data: d, encoding: .utf8) ?? String(data: d, encoding: .windowsCP1252) }
}
struct Reiter: View { let L: [(String, String)]; @Binding var wahl: String
    var body: some View { ScrollView(.horizontal) { HStack(spacing: 24) { ForEach(L, id: \.0) { k, n in Button { withAnimation(.snappy) { wahl = k } } label: { Text(n).font(.j(19)).foregroundStyle(wahl == k ? .white : Color.leise).frame(minHeight: 46).overlay(alignment: .bottom) { Rectangle().fill(wahl == k ? Color.glut : .clear).frame(height: 1.5) } }.accessibilityAddTraits(wahl == k ? .isSelected : []).accessibilityIdentifier("reiter-\(k)") } } }.scrollIndicators(.hidden).padding(.horizontal, -24).contentMargins(.horizontal, 24, for: .scrollContent) }
}
struct Abschnitt: View { let a: Wert
    private func zahl(_ n: Double) -> String { n.formatted(.number.precision(.fractionLength(0)).locale(Lesart.ort)) }
    var body: some View { VStack(alignment: .leading, spacing: 0) { if a.titel.da { Text(a.titel.s).font(.j(21)).padding(.top, 26).padding(.bottom, 8) }; let L = a["L"].l, m = max(1, L.compactMap { $0.w.n.map(abs) }.max() ?? 1)
        switch a.art.s {
        case "balken": ForEach(Array(L.enumerated()), id: \.offset) { _, x in VStack(alignment: .leading, spacing: 7) { HStack(alignment: .firstTextBaseline) { Text(x["n"].s).font(.j(17)); Spacer(); Text(zahl(x.w.n ?? 0) + (a.einheit.da ? " " + a.einheit.s : "")).font(.j(17)).monospacedDigit() }; GeometryReader { g in Rectangle().fill(Color.glut).frame(width: max(3, g.size.width * abs(x.w.n ?? 0) / m)) }.frame(height: 4); if x.x.da { Text(x.x.s).font(.j(14)).foregroundStyle(Color.leise) } }.padding(.vertical, 9).accessibilityElement(children: .combine) }
        case "verlauf": HStack(alignment: .bottom, spacing: 6) { ForEach(Array(L.enumerated()), id: \.offset) { _, x in VStack(spacing: 6) { Rectangle().fill(LinearGradient(colors: [(x.w.n ?? 0) < 0 ? .orange : .glut, .glut.opacity(0.3)], startPoint: .top, endPoint: .bottom)).frame(height: max(2, 120 * abs(x.w.n ?? 0) / m)); Text(x["n"].s).font(.j(12)).foregroundStyle(Color.leise).lineLimit(1).minimumScaleFactor(0.7) }.frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(x["n"].s): \(zahl(x.w.n ?? 0))") } }.frame(height: 150, alignment: .bottom)
        case "text": Hinweis(a.t.s)
        default: ForEach(Array(L.enumerated()), id: \.offset) { _, x in Strich(); HStack(alignment: .firstTextBaseline, spacing: 14) { VStack(alignment: .leading, spacing: 3) { Text(x["n"].s).font(.j(17)); if x.x.da { Text(x.x.s).font(.j(14)).foregroundStyle(x.warn.b ? .orange : Color.leise) } }; Spacer(minLength: 0); Text(x.w.s).font(.j(16)).foregroundStyle(x.warn.b ? .orange : .white).multilineTextAlignment(.trailing) }.padding(.vertical, 12).accessibilityElement(children: .combine) } }
    }.frame(maxWidth: .infinity, alignment: .leading) }
}
/// Der Radar: gebündelte Meldungen mit gezählten Quellen
struct RadarSeite: View {
    @Environment(Kern.self) private var kern; @Environment(\.openURL) private var oeffne; @State private var gruppe = "Deine Unternehmen"; @State private var d: Wert?; @State private var fehler: String?
    private let gruppen = ["Deine Unternehmen", "Kurdistan", "Region", "Geld", "Zukunft", "Welt"].map { ($0, $0) }
    /// Viele Quellen und ungewöhnliche Mengen zuerst. Rein, unit-getestet.
    nonisolated static func ordne(_ L: [Wert]) -> [Wert] { func p(_ g: Wert) -> Double { (g.buendel.l.compactMap { $0.anzahl.n }.max() ?? 0) + (g.laut.s == "ungewöhnlich viel" ? 6 : 0) }; return L.sorted { p($0) > p($1) } }
    var body: some View {
        Reiter(L: gruppen, wahl: $gruppe)
        if let d { ForEach(Array(Self.ordne(d.gebiete.l.filter { $0.gruppe.s == gruppe }).enumerated()), id: \.offset) { _, g in VStack(alignment: .leading, spacing: 0) { HStack { Text(g.name.s).foregroundStyle(Color.leise); if g.laut.s.hasPrefix("ungewöhnlich") { Text(g.laut.s).foregroundStyle(Color.glut) } }.font(.j(15)).padding(.top, 28); if g.buendel.l.isEmpty { Hinweis("Gerade nichts Neues.") }; ForEach(Array(g.buendel.l.prefix(3).enumerated()), id: \.offset) { i, b in Button { if let u = URL(string: b.adresse.s), u.scheme == "https" { oeffne(u) } } label: { VStack(alignment: .leading, spacing: 5) { Text(b.titel.s).font(.j(i == 0 ? 24 : 17)).multilineTextAlignment(.leading); Text((b.anzahl.n ?? 0) > 1 ? "\(b.anzahl.s) Quellen: \(b.quellen.l.prefix(3).map(\.s).joined(separator: ", "))" : "nur eine Quelle: \(b.quellen[0].s)").font(.j(14)).foregroundStyle(Color.leise) }.frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 10).contentShape(.rect) } } } } } else if let fehler { Hinweis(fehler) } else { ProgressView().padding(.vertical, 40) }
        Hinweis("Schlagzeilen sind keine geprüften Tatsachen. Darum steht die Zahl der Quellen dabei.")
        Color.clear.frame(height: 1).task { do { d = try await kern.server.tu("radar", privat: false) } catch { fehler = error.localizedDescription } }
    }
}
