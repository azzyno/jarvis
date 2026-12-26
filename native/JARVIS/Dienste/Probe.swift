#if DEBUG
import Foundation

/// Nur für automatische Prüfungen (Startargument -probe): antwortet anstelle des Servers mit erfundenen Beispielen. In der ausgelieferten Fassung fehlt diese Datei.
final class Probenetz: URLProtocol {
    static var an: Bool { ProcessInfo.processInfo.arguments.contains("-probe") }
    static func server() -> Server { let k = URLSessionConfiguration.ephemeral; k.protocolClasses = [Probenetz.self]; return Server(sitzung: { ProcessInfo.processInfo.arguments.contains("-angemeldet") ? "probe" : nil }, netz: URLSession(configuration: k)) }
    override class func canInit(with r: URLRequest) -> Bool { r.url?.host() == Server.ort.host() }
    override class func canonicalRequest(for r: URLRequest) -> URLRequest { r }
    override func stopLoading() {}
    override func startLoading() {
        let u = request.url!, a = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "a" }?.value ?? u.lastPathComponent, k = request.httpBodyStream.map(Self.lies) ?? request.httpBody ?? Data(), s = String(decoding: k, as: UTF8.self)
        let j: String = switch a {
        case "denk" where s.contains("Finanzen"): #"{"t":"karte","x":{"art":"bild","daten":{"form":"balken","titel":"Dein Monat, Beispielzahlen","einheit":"CHF","punkte":[{"name":"Einnahmen","wert":5200},{"name":"Fixkosten","wert":2345},{"name":"Bleibt","wert":2855}],"quelle":"Beispiel"}}}"# + "\n" + #"{"t":"ende","text":"Es bleiben 2855 Franken.","privat":true,"werkzeuge":[{"name":"finanzen"}]}"#
        case "denk" where s.contains("Wetter"): #"{"t":"da"}"# + "\n" + #"{"t":"tut","n":"wetter"}"# + "\n" + #"{"t":"karte","x":{"art":"wetter","daten":{"ort":"Bern","jetzt":{"temp":3.4,"wetter":"Bewölkt"},"stunden":[{"zeit":"14:00","temp":3,"regen_prozent":10},{"zeit":"15:00","temp":3.6,"regen_prozent":10},{"zeit":"16:00","temp":3.1,"regen_prozent":20},{"zeit":"17:00","temp":2,"regen_prozent":45},{"zeit":"18:00","temp":1.2,"regen_prozent":60},{"zeit":"19:00","temp":0.8,"regen_prozent":55},{"zeit":"20:00","temp":0.4,"regen_prozent":30},{"zeit":"21:00","temp":0,"regen_prozent":20}],"tage":[{"datum":"2026-12-26","min":-1,"max":4},{"datum":"2026-12-27","min":-3,"max":1},{"datum":"2026-12-28","min":-4,"max":2},{"datum":"2026-12-29","min":-1,"max":5},{"datum":"2026-12-30","min":0,"max":6}]}}}"# + "\n" + #"{"t":"satz","text":"Drei Grad und bewölkt. Ab fünf wird es nass."}"# + "\n" + #"{"t":"ende","text":"Drei Grad und bewölkt. Ab fünf wird es nass.","werkzeuge":[{"name":"wetter","ok":true}],"karten":[]}"#
        case "denk" where s.contains("Notiz"): #"{"t":"aktion","x":{"art":"anschluss","vorgabe":{"id":"v1","dienst":"Muster Notizen","werkzeug":"Notiz anlegen","angaben":{"titel":"Reifen wechseln","liste":"Auto"}}}}"# + "\n" + #"{"t":"ende","text":"Ich lege die Notiz an, sobald du zustimmst.","werkzeuge":[]}"#
        case "denk": #"{"t":"satz","text":"Verstanden."}"# + "\n" + #"{"t":"ende","text":"Verstanden.","werkzeuge":[]}"#
        case "plan": #"{"ablauf":[{"um":"06:40","was":"Aufstehen","art":"wecken"},{"um":"07:55","was":"Losfahren","art":"los","zusatz":"31 Minuten mit dem Auto"},{"um":"08:30","was":"Besprechung","art":"termin","zusatz":"Beispiel"}],"fehlt":[]}"#
        case "sync": #"{"stand":3,"eintraege":[{"art":"fakt","id":"f1","am":1798300000000,"d":{"text":"Beispiel: Kaffee ohne Zucker","am":1798300000000}},{"art":"aufgabe","id":"a1","am":1798300000000,"d":{"text":"Beispiel: Reifen wechseln","ok":false,"am":1798300000000}}],"abgelehnt":[]}"#
        case "post": #"{"ungelesen":1,"mails":[{"konto":"Beispiel","uid":7,"von":"Café Muster","betreff":"Anfrage für eine Webseite","am":1798300000000,"neu":true,"rundmail":false}],"text":"Guten Tag","von":"Café Muster"}"#
        case "bericht": #"{"text":"Ich habe 14 Prüfungen gemacht. Nichts braucht dich."}"#
        case "anschluss": #"{"ergebnis":"ok"}"#
        case "leitung": #"{"befunde":[{"id":1,"titel":"Beispiel: Rechnung fällig","text":"In drei Tagen","prio":7,"quelle":"Beispiel","agent":"Finanzen"}],"ziele":[{"titel":"Beispiel: Zehn neue Kunden","soll":10,"einheit":"Kunden","status":"aktiv","kurs":{"lage":"zurück","ist":2,"anteil":0.2,"noetig_monat":3}}],"pruefer":[{"n":"Technik","rolle":"Webseiten erreichbar"}]}"#
        default: "{}" }
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: u, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": "application/json"])!, cacheStoragePolicy: .notAllowed); client?.urlProtocol(self, didLoad: Data(j.utf8)); client?.urlProtocolDidFinishLoading(self)
    }
    private static func lies(_ s: InputStream) -> Data { s.open(); defer { s.close() }; var d = Data(), b = [UInt8](repeating: 0, count: 8192); while s.hasBytesAvailable { let n = s.read(&b, maxLength: b.count); if n <= 0 { break }; d.append(b, count: n) }; return d }
}
#endif
