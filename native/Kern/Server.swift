import Foundation

enum Fehler: LocalizedError, Equatable {
    case nichtAngemeldet, abgelaufen, server(String), netz
    var errorDescription: String? { switch self { case .nichtAngemeldet: "Dafür meldest du dich einmal an."; case .abgelaufen: "Deine Anmeldung ist abgelaufen."; case .server(let t): t; case .netz: "Ich erreiche den Server gerade nicht." } }
}

/// Direkte Verbindung zum JARVIS Core. Derselbe Server, dasselbe Gedächtnis und dieselben Agenten wie überall.
struct Server: Sendable {
    static let ort = URL(string: "https://tecpwlfbpiimkrjpanbt.supabase.co/functions/v1/jarvis/")!
    static let herkunft = "https://azzyno.github.io"
    var sitzung: @Sendable () -> String? = { Schluesselbund.lies("sitzung") }
    var netz: URLSession = { let k = URLSessionConfiguration.ephemeral; k.waitsForConnectivity = false; k.timeoutIntervalForRequest = 60; k.urlCache = nil; return URLSession(configuration: k) }()

    func anfrage(_ pfad: String, _ frage: [String: String] = [:], koerper: Wert? = nil, privat: Bool, frist: TimeInterval = 25) throws -> URLRequest {
        var c = URLComponents(url: Self.ort.appending(path: pfad), resolvingAgainstBaseURL: false)!
        c.queryItems = frage.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } + [URLQueryItem(name: "forceFunctionRegion", value: "eu-central-1")]
        var r = URLRequest(url: c.url!, timeoutInterval: frist); r.setValue(Self.herkunft, forHTTPHeaderField: "Origin")
        if let koerper { r.httpMethod = "POST"; r.httpBody = try JSONEncoder().encode(koerper); r.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        if let s = sitzung() { r.setValue("Bearer " + s, forHTTPHeaderField: "Authorization") } else if privat { throw Fehler.nichtAngemeldet }
        return r
    }
    /// Eine Anfrage an den Core. a: Name der Aktion
    func tu(_ a: String, _ koerper: [String: Wert] = [:], privat: Bool = true, frist: TimeInterval = 25) async throws -> Wert {
        try Self.pruefe(try await hole(anfrage("os", ["a": a], koerper: .objekt(koerper), privat: privat, frist: frist)))
    }
    func lies(_ pfad: String, _ frage: [String: String] = [:]) async throws -> Wert { try Self.pruefe(try await hole(anfrage(pfad, frage, privat: false))) }

    private func hole(_ r: URLRequest) async throws -> (Data, URLResponse) { do { return try await netz.data(for: r) } catch is CancellationError { throw CancellationError() } catch { throw Fehler.netz } }
    static func pruefe(_ x: (Data, URLResponse)) throws -> Wert {
        let w = Wert.lies(x.0) ?? .nichts, code = (x.1 as? HTTPURLResponse)?.statusCode ?? 0
        if code == 401 { throw Fehler.abgelaufen }; guard (200..<300).contains(code) else { throw Fehler.server(w.error.da ? w.error.s : "Der Server antwortet mit \(code).") }; return w
    }

    /// Denken mit Werkzeugen. Ereignisse kommen einzeln an: satz, karte, aktion, zwischen, tut, ende.
    func denke(_ verlauf: [Zeile], ort: Standort? = nil, bild: String? = nil, kontext: String = "", gehoer: [String] = []) -> AsyncThrowingStream<Wert, Error> {
        AsyncThrowingStream { k in
            let lauf = Task {
                do {
                    var b: [String: Wert] = ["strom": .wahr(true), "messages": .liste(verlauf.suffix(16).map { .objekt(["role": .text($0.vonIhm ? "user" : "assistant"), "content": .text(String($0.text.prefix(3000)))]) }), "kontext": .text(kontext)]
                    if let ort { b["ort"] = .objekt(["name": .text(ort.name), "lat": .zahl(ort.lat), "lon": .zahl(ort.lon)]) }; if let bild { b["bild"] = .text(bild) }; if !gehoer.isEmpty { b["gehoer"] = .objekt(["lesarten": .liste(gehoer.prefix(8).map { .text($0) })]) }
                    let (strom, antwort): (URLSession.AsyncBytes, URLResponse); do { (strom, antwort) = try await netz.bytes(for: anfrage("os", ["a": "denk"], koerper: .objekt(b), privat: false, frist: 70)) } catch is CancellationError { throw CancellationError() } catch let e as Fehler { throw e } catch { throw Fehler.netz }
                    guard (antwort as? HTTPURLResponse)?.statusCode == 200 else { var d = Data(); for try await x in strom { d.append(x); if d.count > 4000 { break } }; _ = try Self.pruefe((d, antwort)); throw Fehler.netz }
                    for try await z in strom.lines { guard let w = Wert.lies(Data(z.utf8)) else { continue }; if w.t.s == "fehler" { throw Fehler.server(w.error.s) }; k.yield(w); if w.t.s == "ende" { break } }
                    k.finish()
                } catch { k.finish(throwing: error) }
            }
            k.onTermination = { _ in lauf.cancel() }
        }
    }
    /// Ein Satz mit der Stimme Charon, fertig als Tondatei. Für Uhr und Auto, wo keine Echtzeitleitung offen ist.
    func rede(_ text: String) async throws -> Data { let (d, a) = try await hole(anfrage("tts", koerper: .objekt(["text": .text(String(text.prefix(900)))]), privat: false, frist: 25)); guard (a as? HTTPURLResponse)?.statusCode == 200, d.count > 1000 else { throw Fehler.server("Charon ist gerade nicht verfügbar.") }; return d }
    /// Ausweis für genau eine Echtzeitsitzung. Der Schlüssel von Google bleibt auf dem Server.
    func ausweis(_ art: String, _ mehr: [String: Wert] = [:]) async throws -> Wert { try Self.pruefe(try await hole(anfrage("tts", koerper: .objekt(["live": .zahl(1), "art": .text(art)].merging(mehr) { a, _ in a }), privat: false, frist: 10))) }
}

struct Zeile: Codable, Hashable, Identifiable, Sendable { var id = UUID(); var vonIhm: Bool; var text: String; var am = Date() }
struct Standort: Codable, Hashable, Sendable { var name: String; var lat: Double; var lon: Double }
