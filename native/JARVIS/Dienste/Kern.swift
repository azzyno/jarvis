import CoreLocation
import Observation
import SwiftUI
import UserNotifications
import WidgetKit

/// Wohin die Welt gerade schaut. Sie folgt dem Gespräch.
enum Blick: Equatable { case erde, ort(Standort), himmel(String)
    var name: String { switch self { case .erde: "Erde"; case .ort(let o): o.name; case .himmel(let h): h } } }
struct Karte: Identifiable, Equatable { let id = UUID(); let art: String; let d: Wert }
struct Merksatz: Codable, Identifiable, Hashable { var id: String; var text: String; var am: Double; var kategorie: String? }
struct Aufgabe: Codable, Identifiable, Hashable { var id: String; var text: String; var um: Double?; var ok: Bool; var am: Double; var gemeldet: Bool?
    var wann: Date? { um.map { Date(timeIntervalSince1970: $0 / 1000) } } }
struct Entwurf: Identifiable, Equatable { let id = UUID(); var d: Wert; var betreff: String; var text: String; var an: String }

/// Der Kern der App: ein Gespräch, ein Gedächtnis, eine Welt. Alles andere sieht nur hinein.
@MainActor @Observable final class Kern {
    let server: Server
    let charon: Charon
    @ObservationIgnored let geraet = Geraetestimme()
    @ObservationIgnored let anmeldung = Anmeldung()
    @ObservationIgnored let wo = Ortung()
    @ObservationIgnored let speicher: Speicher
    private(set) var zeilen: [Zeile] = []
    private(set) var karten: [Karte] = []
    private(set) var merksaetze: [Merksatz] = []
    private(set) var aufgaben: [Aufgabe] = []
    private(set) var gespraeche: [Wert] = []
    private(set) var angemeldet = false
    private(set) var denkt = false
    private(set) var tut = ""
    private(set) var antwort = ""
    var blick: Blick = .erde
    var entwurf: Entwurf?
    var freigabe: Freigabe?
    private(set) var wichtig: [Jetzt] = []
    @ObservationIgnored private var wichtigAm = Date.distantPast
    var seite: Seite?
    var gesperrt = false
    var meldung: String?
    @ObservationIgnored private var gesehen: [String: String] = [:]
    @ObservationIgnored private var stand = 0.0
    @ObservationIgnored private var wartet: Task<Void, Never>?
    @ObservationIgnored private var weg: Date?
    enum Seite: String, Identifiable, CaseIterable { case tag = "Dein Tag", akten = "Akten", buch = "Buch", radar = "Radar", studio = "Studio", post = "Post", geld = "Geld", agenten = "Agenten", gedaechtnis = "Gedächtnis", kamera = "Kamera", fahren = "Fahren", einrichten = "Einrichten"; var id: String { rawValue } }

    init(server: Server = Server(), speicher: Speicher = Speicher()) {
        self.server = server; self.speicher = speicher; charon = Charon(server: server); angemeldet = server.sitzung() != nil
        let a = speicher.lies(); merksaetze = a.merksaetze; aufgaben = a.aufgaben; zeilen = a.zeilen; stand = a.stand; gesehen = a.gesehen; gesperrt = angemeldet && a.sperre
        charon.kontext = { [weak self] in self?.kontextLive() ?? [:] }
        charon.werkzeug = { [weak self] t in await self?.auftragVonCharon(t) }
        charon.runde = { [weak self] f, a in self?.merke(f, a) }
    }

    // MARK: Gespräch
    private func kontextLive() -> [String: Wert] {
        ["verlauf": .liste(zeilen.suffix(8).filter { !Vertraulich.ist($0.text) }.map { .objekt(["role": .text($0.vonIhm ? "user" : "assistant"), "content": .text($0.text)]) }), "wo": .text(blick.name)]
    }
    private func merke(_ f: String, _ a: String) { if !f.isEmpty { zeilen.append(.init(vonIhm: true, text: f)) }; if !a.isEmpty { zeilen.append(.init(vonIhm: false, text: a)) }; if zeilen.count > 60 { zeilen.removeFirst(zeilen.count - 60) }; if let z = Blick.aus(f) { reise(z) }; sichere() }
    private func auftragVonCharon(_ t: String) async -> String? {
        if t.range(of: "gespräch beenden", options: .caseInsensitive) != nil { Task { try? await Task.sleep(for: .seconds(2)); charon.stopp() }; return "Beendet." }
        do { let r = try await denke(t, still: true); guard r.privat else { return r.text }; await geraet.sprich(r.text); return nil } catch { return "Das ging nicht: " + error.localizedDescription }
    }
    /// Getippt oder über Siri gefragt
    func frage(_ t: String, bild: String? = nil) async { let t = t.trimmingCharacters(in: .whitespacesAndNewlines); guard !t.isEmpty else { return }; do { let r = try await denke(t, bild: bild); if vorlesen { await sprich(r.text, privat: r.privat) } } catch is CancellationError {} catch { meldung = error.localizedDescription } }
    var vorlesen: Bool { get { UserDefaults.standard.bool(forKey: "vorlesen") } set { UserDefaults.standard.set(newValue, forKey: "vorlesen") } }
    func sprich(_ t: String, privat: Bool) async { if !privat, await charonSpricht(t) { return }; await geraet.sprich(t) }
    private var laut: Lautsprecher?
    private func charonSpricht(_ t: String) async -> Bool { guard !charon.an, let d = try? await server.rede(t) else { return false }; laut = Lautsprecher(d); await laut?.spiele(); return laut != nil }

    @discardableResult func denke(_ t: String, bild: String? = nil, still: Bool = false, gehoer: [String] = []) async throws -> (text: String, privat: Bool) {
        if bild == nil, let w = Helfer.aus(t) { denkt = true; let r = await Helfer.erledige(w); denkt = false; antwort = r; karten = []; if !still { zeilen.append(.init(vonIhm: true, text: t)); zeilen.append(.init(vonIhm: false, text: r)); sichere() }; return (r, true) }
        denkt = true; tut = ""; antwort = ""; karten = []; if !still { zeilen.append(.init(vonIhm: true, text: t)) }; if let z = Blick.aus(t) { reise(z) }; defer { denkt = false; tut = "" }
        var W: [String] = [], text = "", privat = false, erinnert = false; let H = still ? zeilen + [.init(vonIhm: true, text: t)] : zeilen
        do {
            for try await e in server.denke(H, ort: wo.jetzt, bild: bild, gehoer: gehoer) {
                switch e.t.s {
                case "satz": antwort += (antwort.isEmpty ? "" : " ") + e.text.s; case "neu": antwort = ""
                case "tut": W.append(e["n"].s); tut = Werktext.fuer(e["n"].s); case "karte": karten.append(Karte(art: e.x.art.s, d: e.x.daten)); case "aktion": tue(e.x)
                case "ende": text = e.text.s; privat = e.privat.b; erinnert = false; W += e.werkzeuge.l.map(\.name.s); if karten.isEmpty { karten = e.karten.l.map { Karte(art: $0.art.s, d: $0.daten) } }
                default: break }
            }
        } catch Fehler.abgelaufen { abmelden(); throw Fehler.abgelaufen }
        /* Kein Netz: Das iPhone antwortet selbst, aus dem, was hier liegt, und sagt es dazu */
        catch where bild == nil && Self.ohneVerbindung(error) && Denker.bereit { tut = "Ohne Netz"; let hier = ohneNetz(); let a = try await Denker.denke(.frage(t), hier); text = "Ohne Netz, nur aus dem, was auf dem iPhone liegt: " + a; privat = true }
        text = text.replacingOccurrences(of: #"\[\[[^\]]*\]\]"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines); antwort = text; if !still { zeilen.append(.init(vonIhm: false, text: text)); sichere() }
        Haptik.fertig(); return (text, privat || Vertraulich.ist(text, frage: t, werkzeuge: W, erinnert: erinnert))
    }
    private static func ohneVerbindung(_ e: Error) -> Bool { if let f = e as? Fehler { return f == .netz }; return (e as? URLError).map { [.notConnectedToInternet, .networkConnectionLost, .cannotConnectToHost, .cannotFindHost, .timedOut, .dataNotAllowed].contains($0.code) } ?? false }
    /// Was ohne Server da ist: Aufgaben, Gemerktes, die letzten Sätze
    private func ohneNetz() -> String {
        let f = Date.FormatStyle(date: .complete, time: .shortened, locale: .init(identifier: "de_CH")); var L: [String] = ["Jetzt: " + Date().formatted(f), "Offene Aufgaben:"]
        for a in offen.prefix(20) { var z = "- " + a.text; if let w = a.wann { z += ", " + w.formatted(f) }; L.append(z) }
        L.append("Gemerkt:"); for m in merksaetze.prefix(25) { L.append("- " + m.text) }
        L.append("Zuletzt gesprochen:"); for z in zeilen.suffix(6) { let wer = z.vonIhm ? "Er: " : "JARVIS: "; L.append(wer + z.text) }
        return L.joined(separator: "\n")
    }
    private func tue(_ a: Wert) {
        switch a.art.s {
        case "ort": if let lat = a.lat.n, let lon = a.lon.n { reise(.ort(.init(name: a.name.s, lat: lat, lon: lon))) }
        case "raum": if let z = Blick.aus(a.befehl.s) { reise(z) } else if let s = Seite.aus(a.befehl.s) { seite = s }
        case "aufgabe": neueAufgabe(a.text.s, a.um.n)
        case "merken": if a.frage.b { meldung = "Soll ich mir merken: «\(a.text.s)»? Sag einfach «Ja, merk dir das»." } else { merkeDir(a.text.s, a.kategorie.s) }
        case "kurzbefehl": if let u = Helfer.kurzbefehl(a.name.s, a.eingabe.s) { UIApplication.shared.open(u) { ok in if !ok { Task { @MainActor in self.meldung = "Die App Kurzbefehle fehlt auf diesem Gerät." } } } }
        case "anschluss": let v = a.vorgabe; freigabe = Freigabe(id: v.id.s, dienst: v.dienst.s, werkzeug: v.werkzeug.s, angaben: v.angaben.o.sorted { $0.key < $1.key }.map { "\($0.key.replacingOccurrences(of: "_", with: " ")): \($0.value.klar)" }, zerstoert: v.zerstoert.b, heikel: v.heikel.b); Haptik.beginn()
        case "mailentwurf": let e = a.entwurf; entwurf = Entwurf(d: e, betreff: e.betreff.s, text: e.text.s, an: e.an.s)
        default: break }
    }
    func reise(_ z: Blick) { guard z != blick else { return }; withAnimation(.smooth(duration: 1.2)) { blick = z }; Haptik.reise() }
    /// Kurmancî: Das iPhone versteht selbst, der Server bekommt nur die Lesarten und darf nichts dazuerfinden. Charon antwortet.
    func sprichKurdisch() async { let o = Ohr.eins; if o.hoert { o.stopp(); return }; guard o.stand == .bereit else { meldung = Ohr.geraet ?? "Lade zuerst das Sprachmodell für Kurmancî. Du findest es unter Einrichten."; return }; if charon.an { charon.stopp() }; leere()
        do { let L = try await o.satz(); guard let erste = L.first else { meldung = "Ich habe nichts verstanden."; return }; let r = try await denke(erste, gehoer: L); await sprich(r.text, privat: r.privat) } catch is CancellationError {} catch { meldung = error.localizedDescription } }
    func zeige(_ t: String) { antwort = t; Haptik.fertig() }
    func leere() { karten = []; antwort = ""; meldung = nil }

    // MARK: Gedächtnis, auf allen Geräten dasselbe
    func merkeDir(_ t: String, _ k: String = "") { guard t.count > 2 else { return }; merksaetze.insert(.init(id: "f" + UUID().uuidString.prefix(8).lowercased(), text: t, am: jetzt, kategorie: k.isEmpty ? nil : k), at: 0); sichere(); gleicheAb() }
    func vergiss(_ m: Merksatz) { merksaetze.removeAll { $0.id == m.id }; sichere(); gleicheAb() }
    func neueAufgabe(_ t: String, _ um: Double? = nil) { guard !t.isEmpty else { return }; let a = Aufgabe(id: "a" + UUID().uuidString.prefix(8).lowercased(), text: t, um: um, ok: false, am: jetzt, gemeldet: false); aufgaben.append(a); Erinnerung.plane(a); sichere(); gleicheAb(); Haptik.fertig() }
    func hake(_ a: Aufgabe) { guard let i = aufgaben.firstIndex(where: { $0.id == a.id }) else { return }; aufgaben[i].ok.toggle(); Erinnerung.plane(aufgaben[i]); sichere(); gleicheAb(); Haptik.fertig() }
    func loesche(_ a: Aufgabe) { aufgaben.removeAll { $0.id == a.id }; Erinnerung.weg(a.id); sichere(); gleicheAb() }
    var offen: [Aufgabe] { aufgaben.filter { !$0.ok }.sorted { ($0.um ?? .infinity) < ($1.um ?? .infinity) } }
    private var jetzt: Double { (Date().timeIntervalSince1970 * 1000).rounded() }
    private func sichere() { speicher.schreibe(.init(merksaetze: merksaetze, aufgaben: aufgaben, zeilen: Array(zeilen.suffix(60)), stand: stand, gesehen: gesehen, sperre: speicher.lies().sperre)); Schaufenster.zeige(offen.first) }
    func gleicheAb(sofort: Bool = false) { wartet?.cancel(); wartet = Task { if !sofort { try? await Task.sleep(for: .seconds(2)) }; guard !Task.isCancelled else { return }; try? await abgleich() } }
    func abgleich() async throws {
        guard angemeldet else { return }; var A: [Wert] = []; let t = jetzt
        func kurz<T: Encodable>(_ x: T) -> String { let e = JSONEncoder(); e.outputFormatting = .sortedKeys; return (try? e.encode(x)).map { String(decoding: $0, as: UTF8.self) } ?? "" }
        func sammle<T: Codable & Identifiable>(_ art: String, _ L: [T]) where T.ID == String { for x in L where gesehen[art + ":" + x.id] != kurz(x) { A.append(.objekt(["art": .text(art), "id": .text(x.id), "am": .zahl(t), "d": Wert.lies(Data(kurz(x).utf8)) ?? .nichts])) }; let da = Set(L.map(\.id)); for k in gesehen.keys where k.hasPrefix(art + ":") && !da.contains(String(k.dropFirst(art.count + 1))) { A.append(.objekt(["art": .text(art), "id": .text(String(k.dropFirst(art.count + 1))), "am": .zahl(t), "weg": .wahr(true)])) } }
        sammle("fakt", merksaetze); sammle("aufgabe", aufgaben)
        let r: Wert; do { r = try await server.tu("sync", ["seit": .zahl(stand), "aenderungen": .liste(Array(A.prefix(400)))]) } catch Fehler.abgelaufen { abmelden(); throw Fehler.abgelaufen }
        for e in r.eintraege.l { let id = e.id.s, d = try? JSONEncoder().encode(e.d)
            switch e.art.s {
            case "fakt": merksaetze.removeAll { $0.id == id }; if !e.weg.b, let d, var m = try? JSONDecoder().decode(Merksatz.self, from: d.mitId(id)) { m.id = id; merksaetze.append(m) }
            case "aufgabe": aufgaben.removeAll { $0.id == id }; if !e.weg.b, let d, var a = try? JSONDecoder().decode(Aufgabe.self, from: d.mitId(id)) { a.id = id; aufgaben.append(a); Erinnerung.plane(a) } else { Erinnerung.weg(id) }
            case "gespraech": gespraeche.removeAll { $0.id.s == id }; if !e.weg.b { gespraeche.append(.objekt(e.d.o.merging(["id": .text(id)]) { a, _ in a })) }
            default: break } }
        merksaetze.sort { $0.am > $1.am }; stand = r.stand.n ?? stand; gesehen = Dictionary(merksaetze.map { ("fakt:" + $0.id, kurz($0)) } + aufgaben.map { ("aufgabe:" + $0.id, kurz($0)) }) { a, _ in a }; sichere()
    }

    // MARK: Anmeldung und Leben der App
    func anmelden() async { do { try await anmeldung.anmelden(); angemeldet = true; stand = 0; Haptik.fertig(); Uhrdraht.teile(); try? await abgleich() } catch is CancellationError {} catch { meldung = error.localizedDescription } }
    func abmelden() { Schluesselbund.setze("sitzung", nil); angemeldet = false; Uhrdraht.teile() }
    func imHintergrund() { weg = Date(); if !charon.an { geraet.stopp() }; Erinnerung.planeHintergrund() }
    /// Was jetzt zählt, höchstens zwei Punkte: losfahren, Fälliges, was ein Agent dringend fand. Kein Sprachmodell, alles vom Core gerechnet.
    func pruefeLage() async {
        guard angemeldet, !gesperrt, Date().timeIntervalSince(wichtigAm) > 300 else { return }; wichtigAm = .now; async let p = try? server.tu("plan", ["tag": .text("heute")]), l = try? server.tu("leitung", frist: 40); let plan = await p ?? .nichts, leitung = await l ?? .nichts; wichtig = Jetzt.waehle(plan: plan, leitung: leitung, aufgaben: offen, um: .now)
    }
    /// Sein Ja gilt für genau diesen einen Aufruf
    func entscheide(_ f: Freigabe, _ ja: Bool) async { freigabe = nil; do { _ = try await server.tu("anschluss", ["tun": .text(ja ? "ja" : "nein"), "id": .text(f.id)], frist: 45); antwort = ja ? "Erledigt bei \(f.dienst)." : "Gut, ich lasse es."; if ja { Haptik.fertig() } } catch { meldung = error.localizedDescription } }
    func imVordergrund() { Ordnerwache.eins.schaue(); Task { await pruefeLage() }; Task { _ = try? await Kalenderblick.sende(server) }; if speicher.lies().sperre, angemeldet, let w = weg, Date().timeIntervalSince(w) > 300 { gesperrt = true }; weg = nil; wo.frage(); gleicheAb(sofort: true) }
    func entsperre() async { if await Gesichtssperre.oeffne() { withAnimation(.smooth) { gesperrt = false }; Haptik.fertig() } }
    var sperre: Bool { get { speicher.lies().sperre } set { var a = speicher.lies(); a.sperre = newValue; speicher.schreibe(a) } }
}
private extension Data { func mitId(_ id: String) -> Data { guard case .objekt(var o)? = Wert.lies(self) else { return self }; o["id"] = .text(id); if o["am"] == nil { o["am"] = .zahl(0) }; if o["ok"] == nil { o["ok"] = .wahr(false) }; return (try? JSONEncoder().encode(Wert.objekt(o))) ?? self } }

/// Was er gerade tut, in Worten statt Funktionsnamen
enum Werktext { static func fuer(_ n: String) -> String { ["wetter": "Wetter", "route": "Weg", "fahrt": "Fahrt", "kalender": "Kalender", "mails": "Post", "mail_lesen": "Post", "finanzen": "Finanzen", "recherche": "Recherche", "maerkte": "Märkte", "nachrichten": "Nachrichten", "weltlage": "Weltlage", "tag_planen": "Tagesplan", "gedaechtnis_suchen": "Gedächtnis", "projekte": "Aufträge", "agentenbericht": "Agenten"][n] ?? "Moment" } }

extension Blick {
    private static let sterne: [String: String] = ["mond": "Mond", "mars": "Mars", "jupiter": "Jupiter", "saturn": "Saturn", "merkur": "Merkur", "venus": "Venus", "neptun": "Neptun", "ganymed": "Ganymed", "kallisto": "Kallisto", "europa der mond": "Europa", "sonnensystem": "Saturn", "universum": "Saturn", "weltraum": "Mars", "weltall": "Mars"]
    /// Worum geht es im Satz? Nur Eindeutiges bewegt die Welt, Orte liefert der Core mit Koordinaten.
    static func aus(_ t: String) -> Blick? { let k = " " + t.lowercased().components(separatedBy: CharacterSet.letters.inverted).joined(separator: " ") + " "; if k.contains(" zurück zur erde ") || k == " erde " || k.contains(" zeig mir die erde ") { return .erde }; for (w, n) in sterne where k.contains(" \(w) ") { return .himmel(n) }; return nil }
}
extension Kern.Seite { static func aus(_ b: String) -> Self? { ["mein tag": .tag, "buch": .buch, "akten": .akten, "unterlagen": .akten, "dokumente": .akten, "radar": .radar, "studio": .studio, "post": .post, "finanzen": .geld, "vermögen": .geld, "agenten": .agenten, "gedächtnis": .gedaechtnis][b.lowercased()] } }

/// Gesichert auf dem Gerät, verschlüsselt durch iOS, solange es gesperrt ist
struct Speicher: Sendable {
    struct Inhalt: Codable, Sendable { var merksaetze: [Merksatz] = [], aufgaben: [Aufgabe] = [], zeilen: [Zeile] = [], stand = 0.0, gesehen: [String: String] = [:], sperre = true }
    var datei = URL.applicationSupportDirectory.appending(path: "jarvis.json")
    func lies() -> Inhalt { (try? Data(contentsOf: datei)).flatMap { try? JSONDecoder().decode(Inhalt.self, from: $0) } ?? .init() }
    func schreibe(_ i: Inhalt) { try? FileManager.default.createDirectory(at: datei.deletingLastPathComponent(), withIntermediateDirectories: true); if let d = try? JSONEncoder().encode(i) { try? d.write(to: datei, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) } }
}

/// Standort nur während der Nutzung und nur ungefähr
@MainActor final class Ortung: NSObject, CLLocationManagerDelegate {
    private let m = CLLocationManager(); private(set) var jetzt: Standort?
    override init() { super.init(); m.delegate = self; m.desiredAccuracy = kCLLocationAccuracyKilometer }
    func erlaube() { m.requestWhenInUseAuthorization() }
    /// Auf wenige Meter genau, nur auf ausdrücklichen Wunsch: für den Parkplatz. Der Wert bleibt auf dem iPhone.
    func genau() async -> Standort? { guard [.authorizedWhenInUse, .authorizedAlways].contains(m.authorizationStatus) else { return nil }; return await withTaskGroup(of: Standort?.self) { g in g.addTask { do { for try await u in CLLocationUpdate.liveUpdates(.default) { if let l = u.location, l.horizontalAccuracy >= 0, l.horizontalAccuracy < 60, abs(l.timestamp.timeIntervalSinceNow) < 120 { return Standort(name: "", lat: l.coordinate.latitude, lon: l.coordinate.longitude) } } } catch {}; return nil }; g.addTask { try? await Task.sleep(for: .seconds(6)); return nil }; let r = await g.next() ?? nil; g.cancelAll(); return r } }
    func frage() { if [.authorizedWhenInUse, .authorizedAlways].contains(m.authorizationStatus) { m.requestLocation() } }
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations L: [CLLocation]) { guard let l = L.last else { return }; let lat = l.coordinate.latitude, lon = l.coordinate.longitude; Task { @MainActor in self.jetzt = Standort(name: "Standort", lat: (lat * 1000).rounded() / 1000, lon: (lon * 1000).rounded() / 1000) } }
    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}
    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) { Task { @MainActor in self.frage() } }
}

/// Ein fremder Dienst soll etwas tun. JARVIS legt es vor, er entscheidet.
struct Freigabe: Identifiable, Equatable { let id, dienst, werkzeug: String; let angaben: [String]; let zerstoert, heikel: Bool }
struct Jetzt: Identifiable, Equatable {
    let titel, text: String; let seite: Kern.Seite; let rang: Int; var id: String { titel }
    /// Rein, unit-getestet: nur was in den nächsten zwei Stunden zählt oder ein Agent als dringend meldet
    static func waehle(plan: Wert, leitung: Wert, aufgaben: [Aufgabe], um jetzt: Date) -> [Jetzt] {
        var L: [Jetzt] = []; if let ms = plan.losfahren_ms.n { let m = Int((ms / 1000 - jetzt.timeIntervalSince1970) / 60); if (-5...120).contains(m) { L.append(.init(titel: m <= 0 ? "Jetzt losfahren" : "In \(m) Minuten losfahren", text: plan.losfahren.s, seite: .fahren, rang: m <= 20 ? 0 : 2)) } }
        for a in aufgaben { if let w = a.wann { let m = Int(w.timeIntervalSince(jetzt) / 60); if m < 0 && m > -1440 { L.append(.init(titel: a.text, text: "seit \(Lesart.uhr(w)) fällig", seite: .tag, rang: 1)) } else if (0...120).contains(m) { L.append(.init(titel: a.text, text: "um \(Lesart.uhr(w))", seite: .tag, rang: 3)) } } }
        for b in leitung.befunde.l where (b.prio.n ?? 0) >= 7 && b.art.s != "vorschlag" { L.append(.init(titel: b.titel.s, text: b.agent.s, seite: .agenten, rang: 10 - Int(b.prio.n ?? 0) + 1)) }
        return Array(L.sorted { $0.rang < $1.rang }.prefix(2))
    }
}
