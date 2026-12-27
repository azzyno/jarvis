import AVFoundation
import Observation
import SwiftUI
import WatchConnectivity
import WatchKit

@main struct JarvisUhr: App { @State private var k = UhrKern(); var body: some Scene { WindowGroup { UhrHaus().environment(k) } } }

/// Dieselbe Person, dasselbe Gedächtnis, dieselben Agenten: Die Uhr spricht direkt mit dem Core, auch ohne iPhone in der Nähe.
@MainActor @Observable final class UhrKern: NSObject, WCSessionDelegate {
    private(set) var zeilen: [Zeile] = []
    private(set) var antwort = ""
    private(set) var denkt = false
    private(set) var spricht = false
    private(set) var angemeldet = Schluesselbund.lies("sitzung") != nil
    private(set) var aufgaben: [(id: String, text: String, wann: Date?)] = []
    private(set) var plan: [Wert] = []
    private(set) var wichtig: [Wert] = []
    private(set) var erledigt: [Wert] = []
    private(set) var fehler = ""
    @ObservationIgnored private let server: Server
    @ObservationIgnored private let mund = AVSpeechSynthesizer()
    @ObservationIgnored private var spieler: AVAudioPlayer?
    override init() {
        #if DEBUG
        server = Probenetz.an ? Probenetz.server() : Server(); super.init(); if Probenetz.an { angemeldet = true; beispiel(); return }
        #else
        server = Server(); super.init()
        #endif
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }
    #if DEBUG
    /// Nur für Bildschirmfotos im Simulator: erfundene Beispiele, kein Aufruf an den Server
    private func beispiel() { antwort = "Drei Grad und bewölkt. Ab fünf wird es nass."; plan = Wert.lies(Data(#"[{"um":"06:40","was":"Aufstehen"},{"um":"07:55","was":"Losfahren"},{"um":"08:30","was":"Besprechung"}]"#.utf8))?.l ?? []; aufgaben = [("a", "Reifen wechseln", Date(timeIntervalSinceNow: 7200)), ("b", "Offerte prüfen", nil)]; wichtig = Wert.lies(Data(#"[{"titel":"Rechnung fällig","text":"In drei Tagen, Beispiel"},{"titel":"Webseite wieder erreichbar","text":"Seit 14:10, Beispiel"}]"#.utf8))?.l ?? []; erledigt = Wert.lies(Data(#"[{"titel":"3 Angebote vorbereitet: Cafés","text":"Beispiel","pruefung":"Karte gelesen"}]"#.utf8))?.l ?? [] }
    #endif
    func frage(_ t: String) async {
        let t = t.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }; schweig(); denkt = true; antwort = ""; fehler = ""; zeilen.append(.init(vonIhm: true, text: t)); WKInterfaceDevice.current().play(.start); defer { denkt = false }
        do { var privat = false, W: [String] = [], text = ""; for try await e in server.denke(zeilen) { switch e.t.s { case "satz": antwort += (antwort.isEmpty ? "" : " ") + e.text.s; case "neu": antwort = ""; case "tut": W.append(e["n"].s); case "ende": text = e.text.s; privat = e.privat.b; W += e.werkzeuge.l.map(\.name.s); default: break } }
            text = text.replacingOccurrences(of: #"\[\[[^\]]*\]\]"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines); antwort = text; zeilen.append(.init(vonIhm: false, text: text)); if zeilen.count > 20 { zeilen.removeFirst(zeilen.count - 20) }; denkt = false; WKInterfaceDevice.current().play(.success); await sprich(text, privat: privat || Vertraulich.ist(text, frage: t, werkzeuge: W)) }
        catch Fehler.abgelaufen { melde(nil) } catch { fehler = error.localizedDescription; WKInterfaceDevice.current().play(.failure) }
    }
    /// Charon, wenn erreichbar und nichts Vertrauliches. Sonst spricht die Uhr selbst.
    private func sprich(_ t: String, privat: Bool) async { spricht = true; defer { spricht = false }; try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio); try? AVAudioSession.sharedInstance().setActive(true); if !privat, let d = try? await server.rede(t), let p = try? AVAudioPlayer(data: d) { spieler = p; p.play(); while p.isPlaying { try? await Task.sleep(for: .milliseconds(120)) }; return }; let u = AVSpeechUtterance(string: t); u.voice = AVSpeechSynthesisVoice(language: "de-DE"); mund.speak(u); while mund.isSpeaking { try? await Task.sleep(for: .milliseconds(120)) } }
    func schweig() { spieler?.stop(); spieler = nil; mund.stopSpeaking(at: .immediate) }
    func lade() async { guard angemeldet, !ProcessInfo.processInfo.arguments.contains("-probe") else { return }; do { async let p = server.tu("plan", ["tag": .text("heute")]), s = server.tu("sync", ["seit": .zahl(0), "aenderungen": .liste([])]), l = server.tu("leitung", frist: 40); plan = try await p.ablauf.l; aufgaben = try await s.eintraege.l.filter { $0.art.s == "aufgabe" && !$0.weg.b && !$0.d.ok.b }.map { ($0.id.s, $0.d.text.s, $0.d.um.n.map { Date(timeIntervalSince1970: $0 / 1000) }) }.sorted { ($0.wann ?? .distantFuture) < ($1.wann ?? .distantFuture) }; wichtig = try await l.befunde.l.sorted { ($0.prio.n ?? 0) > ($1.prio.n ?? 0) }; erledigt = ((try? await server.tu("eigen")) ?? .nichts).ergebnisse.l } catch Fehler.abgelaufen { melde(nil) } catch { fehler = error.localizedDescription } }
    func hake(_ id: String, _ text: String, _ wann: Date?) async { aufgaben.removeAll { $0.id == id }; WKInterfaceDevice.current().play(.success); let t = (Date().timeIntervalSince1970 * 1000).rounded(); var d: [String: Wert] = ["text": .text(text), "ok": .wahr(true), "am": .zahl(t), "id": .text(id)]; if let wann { d["um"] = .zahl(wann.timeIntervalSince1970 * 1000) }; _ = try? await server.tu("sync", ["seit": .zahl(0), "aenderungen": .liste([.objekt(["art": .text("aufgabe"), "id": .text(id), "am": .zahl(t), "d": .objekt(d)])])]) }
    /// Vom Handgelenk abhaken, gilt auf allen Geräten
    func fertig(_ b: Wert) async { wichtig.removeAll { $0.id == b.id }; WKInterfaceDevice.current().play(.success); _ = try? await server.tu("befund", ["id": b.id, "status": .text("erledigt")]) }
    private func melde(_ s: String?) { Schluesselbund.setze("sitzung", s); angemeldet = s?.isEmpty == false; if angemeldet { Task { await lade() } } }
    nonisolated func session(_ s: WCSession, activationDidCompleteWith a: WCSessionActivationState, error: Error?) { let t = s.receivedApplicationContext["sitzung"] as? String; Task { @MainActor in if let t, t != Schluesselbund.lies("sitzung") ?? "" { self.melde(t) } } }
    nonisolated func session(_ s: WCSession, didReceiveApplicationContext c: [String: Any]) { let t = c["sitzung"] as? String; Task { @MainActor in self.melde(t) } }
}

struct UhrHaus: View {
    @Environment(UhrKern.self) private var k; @State private var seite = ProcessInfo.processInfo.arguments.contains("-heute") ? 1 : ProcessInfo.processInfo.arguments.contains("-wichtig") ? 2 : 0
    var body: some View { TabView(selection: $seite) { Sprechen().tag(0); Heute().tag(1); NavigationStack { Wichtig() }.tag(2) }.tabViewStyle(.verticalPage).task { await k.lade() } }
}
private let glut = Color(red: 1, green: 0.90, blue: 0.76)
struct UhrWelle: View { var laeuft: Bool; @Environment(\.isLuminanceReduced) private var ruht
    private static let form: [Double] = [0.26, 0.5, 0.8, 1, 0.74, 0.46, 0.24]
    private var lebt: Bool { laeuft && !ruht }
    private func hoch(_ i: Int, _ t: Double) -> Double { guard lebt else { return Self.form[i] }; let w = max(0, sin(t * 3.4 - Double(i) * 0.7)); return 0.2 + 0.75 * w * w }
    private func male(_ c: GraphicsContext, _ g: CGSize, _ t: Double) { let b = g.width / 13; for i in 0..<7 { let h = max(b, g.height * CGFloat(hoch(i, t))); let r = CGRect(x: CGFloat(i * 2) * b, y: (g.height - h) / 2, width: b, height: h); c.fill(Path(roundedRect: r, cornerRadius: b / 2), with: .color(glut)) } }
    var body: some View { TimelineView(.animation(minimumInterval: 1 / 20, paused: !lebt)) { z in Canvas { c, g in male(c, g, z.date.timeIntervalSinceReferenceDate) } }.accessibilityHidden(true) }
}
struct Sprechen: View {
    @Environment(UhrKern.self) private var k
    var body: some View { ScrollView { VStack(alignment: .leading, spacing: 12) {
        if !k.angemeldet { Text("Melde dich auf dem iPhone in JARVIS an. Danach ist die Uhr bereit.").font(.body.weight(.light)) } else {
            Text(k.antwort.isEmpty ? (k.denkt ? "Einen Moment" : "Ja, Boss?") : k.antwort).font(k.antwort.count > 90 ? .body : .title3).fontWeight(.light).opacity(k.denkt && k.antwort.isEmpty ? 0.6 : 1)
            if !k.fehler.isEmpty { Text(k.fehler).font(.footnote).foregroundStyle(.orange) }
            if k.antwort.isEmpty && !k.denkt { ForEach(["Was steht heute an?", "Neue Mails?", "Ich fahre los"], id: \.self) { t in Button { Task { await k.frage(t) } } label: { Text(t).font(.body.weight(.light)).foregroundStyle(glut).frame(maxWidth: .infinity, minHeight: 34, alignment: .leading) }.buttonStyle(.plain) } } } }.frame(maxWidth: .infinity, alignment: .leading) }
        .safeAreaInset(edge: .bottom) { Group { if k.spricht { Button { k.schweig() } label: { HStack { UhrWelle(laeuft: true).frame(width: 40, height: 20); Text("Stopp") } } } else if k.angemeldet { TextFieldLink(prompt: Text("Sprich")) { UhrWelle(laeuft: k.denkt || k.spricht).frame(width: 54, height: 26).padding(.vertical, 4).frame(maxWidth: .infinity) } onSubmit: { t in Task { await k.frage(t) } }.disabled(k.denkt).accessibilityLabel("Mit JARVIS sprechen") } }.padding(.top, 14).background(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.3)], startPoint: .top, endPoint: .bottom).ignoresSafeArea()) } }
}
struct Heute: View {
    @Environment(UhrKern.self) private var k
    var body: some View { List { Section("Heute") { if k.plan.isEmpty { Text("Nichts geplant").foregroundStyle(.secondary) }; ForEach(Array(k.plan.prefix(8).enumerated()), id: \.offset) { _, p in HStack(alignment: .firstTextBaseline) { Text(p.um.s).monospacedDigit().foregroundStyle(glut).font(.footnote); Text(p.was.s) } } }; Section("Aufgaben") { if k.aufgaben.isEmpty { Text("Nichts offen").foregroundStyle(.secondary) }; ForEach(k.aufgaben, id: \.id) { a in Button { Task { await k.hake(a.id, a.text, a.wann) } } label: { VStack(alignment: .leading) { Text(a.text); if let w = a.wann { Text(w, format: .dateTime.weekday().hour().minute()).font(.caption2).foregroundStyle(.secondary) } } } } } }.privacySensitive() }
}
struct Wichtig: View { @Environment(UhrKern.self) private var k
    var body: some View { List { Section(k.wichtig.isEmpty ? "Nichts braucht dich" : "Was dich braucht") { ForEach(Array(k.wichtig.prefix(10).enumerated()), id: \.offset) { _, b in VStack(alignment: .leading, spacing: 2) { Text(b.titel.s).font(.footnote.weight(.medium)); if b.text.da { Text(b.text.s).font(.caption2).foregroundStyle(.secondary) } }.swipeActions { Button { Task { await k.fertig(b) } } label: { Label("Erledigt", systemImage: "checkmark") }.tint(.green) } } }; if !k.erledigt.isEmpty { Section("Selbst erledigt") { ForEach(Array(k.erledigt.prefix(5).enumerated()), id: \.offset) { _, x in NavigationLink { ScrollView { VStack(alignment: .leading, spacing: 8) { Text(x.titel.s).font(.headline.weight(.medium)); Text(x.text.s).font(.footnote); Text("Geprüft: \(x.pruefung.s).").font(.caption2).foregroundStyle(.secondary) }.frame(maxWidth: .infinity, alignment: .leading) } } label: { Text(x.titel.s).font(.footnote) } } } } }.privacySensitive() }
}
