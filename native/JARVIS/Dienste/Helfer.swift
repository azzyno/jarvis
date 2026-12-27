import Contacts
import CoreLocation
import MapKit
import UIKit
import UserNotifications

/// Was das iPhone selbst kann: anrufen, Nachrichten vorbereiten, an einem Ort erinnern, Kurzbefehle starten. Kontakte und Orte bleiben hier, nichts davon geht an den Server.
enum Helfer {
    enum Wunsch: Equatable { case anruf(String), nachricht(String, String), nummer(String), ort(was: String, wo: String) }
    /// Reine Funktion, geprüft
    static func aus(_ t: String) -> Wunsch? {
        let s = t.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: #"^(?:jarvis|boss)[, ]+"#, with: "", options: [.regularExpression, .caseInsensitive]).replacingOccurrences(of: #"[.!]+$"#, with: "", options: .regularExpression)
        func m(_ r: String) -> [String]? { guard let x = try? NSRegularExpression(pattern: r, options: [.caseInsensitive]), let g = x.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) else { return nil }; return (1..<g.numberOfRanges).map { Range(g.range(at: $0), in: s).map { String(s[$0]).trimmingCharacters(in: .whitespaces) } ?? "" } }
        if let g = m(#"^erinner\w* mich (?:daran,? )?(?:an )?(.+?),? (?:wenn|sobald) ich (?:in|bei|beim|im|zu|am|nach) (?:der |dem |den )?(.+?) (?:bin|ankomme|komme|vorbeikomme|vorbeifahre)$"#) { return .ort(was: kurz(g[0]), wo: g[1]) }
        if let g = m(#"^(?:wenn|sobald) ich (?:in|bei|beim|im|zu|am|nach) (?:der |dem |den )?(.+?) (?:bin|ankomme|komme|vorbeikomme|vorbeifahre),? (?:dann )?erinner\w* mich (?:daran,? )?(?:an )?(.+)$"#) { return .ort(was: kurz(g[1]), wo: g[0]) }
        if let g = m(#"^(?:bitte )?ruf(?:e)? (?:bitte |mal |jetzt )*(.+?) (?:bitte |mal |jetzt )*an$"#), name(g[0]) { return .anruf(g[0]) }
        if let g = m(#"^(?:schreib|schick)e? (.+?)(?: eine nachricht)?(?::|, dass) (.+)$"#), name(g[0]) { return .nachricht(g[0], g[1]) }
        if let g = m(#"^(?:was ist |wie ist |gib mir |zeig mir )?die (?:telefon|handy)?nummer von (.+?)\??$"#), name(g[0]) { return .nummer(g[0]) }
        return nil
    }
    private static func name(_ n: String) -> Bool { let w = n.split(separator: " "); return (1...4).contains(w.count) && n.range(of: #"\b(?:mir|mich|ihn|sie|ihm|ihr|einen|eine|kunden|alle)\b"#, options: [.regularExpression, .caseInsensitive]) == nil }
    private static func kurz(_ t: String) -> String { let s = t.replacingOccurrences(of: #"^(?:das|den|die|dem) "#, with: "", options: [.regularExpression, .caseInsensitive]); return s.prefix(1).uppercased() + s.dropFirst() }
    struct Person: Equatable { let name: String; let nummern: [String] }
    /// Alle Wörter müssen am Anfang eines Namensteils stehen. Mehrere Treffer: Er fragt nach, statt zu raten. Rein, geprüft.
    static func waehle(_ P: [Person], _ n: String) -> [Person] { let f = { (s: String) in s.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .init(identifier: "de_CH")) }, W = f(n).split(separator: " "); let T = P.filter { p in let N = f(p.name).split(separator: " "); return !p.nummern.isEmpty && W.allSatisfy { w in N.contains { $0.hasPrefix(w) } } }; let G = T.filter { f($0.name) == f(n) }; return G.isEmpty ? T : G }
    static func waehlbar(_ n: String) -> String { let z = n.replacingOccurrences(of: "(0)", with: "").filter { $0.isNumber || $0 == "+" }; return z.hasPrefix("+") ? "+" + z.dropFirst().filter(\.isNumber) : z.filter(\.isNumber) }

    static func suche(_ n: String) async -> [Person]? {
        let s = CNContactStore(); guard (try? await s.requestAccess(for: .contacts)) == true else { return nil }; let w = n.split(separator: " ").first.map(String.init) ?? n
        let K = [CNContactFormatter.descriptorForRequiredKeys(for: .fullName), CNContactPhoneNumbersKey as CNKeyDescriptor]
        let L = (try? s.unifiedContacts(matching: CNContact.predicateForContacts(matchingName: w), keysToFetch: K)) ?? []; return waehle(L.map { .init(name: CNContactFormatter.string(from: $0, style: .fullName) ?? "", nummern: $0.phoneNumbers.map(\.value.stringValue)) }, n)
    }
    /// Der Satz, den JARVIS dazu sagt. Anrufen und Senden bestätigt immer der Boss: iOS fragt vor dem Anruf, die Nachricht liegt nur bereit.
    @MainActor static func erledige(_ w: Wunsch) async -> String {
        switch w {
        case .ort(let was, let wo): return await erinnere(was, wo)
        case .anruf(let n), .nachricht(let n, _), .nummer(let n):
            guard let P = await suche(n) else { return "Dafür brauche ich deine Kontakte. Du erlaubst sie in den Einstellungen unter JARVIS." }
            guard let p = P.first else { return "\(n) finde ich nicht in deinen Kontakten." }
            guard P.count == 1 else { return "Welchen meinst du: " + P.prefix(4).map(\.name).joined(separator: ", ") + "?" }
            let z = waehlbar(p.nummern[0])
            if case .nummer = w { return "\(p.name): \(p.nummern[0])" }
            if case .nachricht(_, let t) = w { guard let q = t.addingPercentEncoding(withAllowedCharacters: .alphanumerics), let u = URL(string: "sms:\(z)&body=\(q)"), await UIApplication.shared.open(u) else { return "Nachrichten lässt sich hier nicht öffnen." }; return "Die Nachricht an \(p.name) liegt bereit. Senden musst du." }
            guard let u = URL(string: "tel:\(z)"), await UIApplication.shared.open(u) else { return "Anrufen geht auf diesem Gerät nicht." }; return "\(p.name), bestätige den Anruf."
        }
    }
    /// iOS überwacht den Ort selbst, auch wenn JARVIS geschlossen ist. JARVIS erfährt deinen Weg dabei nicht.
    @MainActor static func erinnere(_ was: String, _ wo: String) async -> String {
        guard await Erinnerung.erlaube() else { return "Dafür brauche ich Mitteilungen. Du erlaubst sie in den Einstellungen unter JARVIS." }; Kern.eins.wo.erlaube()
        let r = MKLocalSearch.Request(); r.naturalLanguageQuery = wo; r.region = .init(center: .init(latitude: 46.85, longitude: 7.5), span: .init(latitudeDelta: 1.2, longitudeDelta: 1.6)); guard let o = try? await MKLocalSearch(request: r).start().mapItems.first else { return "\(wo) finde ich auf der Karte nicht. Sag mir den Ort genauer." }
        let k = o.placemark.coordinate, g = CLCircularRegion(center: k, radius: 200, identifier: "ort-" + UUID().uuidString.prefix(8)); g.notifyOnEntry = true; g.notifyOnExit = false; let i = UNMutableNotificationContent(); i.title = o.name ?? wo; i.body = was; i.sound = .default; i.interruptionLevel = .timeSensitive
        do { try await UNUserNotificationCenter.current().add(.init(identifier: g.identifier, content: i, trigger: UNLocationNotificationTrigger(region: g, repeats: false))) } catch { return "Das iPhone hat die Erinnerung nicht angenommen: \(error.localizedDescription)" }
        return "Gut. Sobald du bei \(o.name ?? wo) bist: \(was)."
    }
    /// Apples eigener Rückruf meldet, ob der Kurzbefehl wirklich lief. Erst dann sagt JARVIS «erledigt».
    static func kurzbefehl(_ n: String, _ eingabe: String) -> URL? { var c = URLComponents(string: "shortcuts://x-callback-url/run-shortcut")!; c.queryItems = [.init(name: "name", value: n)] + (eingabe.isEmpty ? [] : [.init(name: "input", value: "text"), .init(name: "text", value: eingabe)]) + [.init(name: "x-success", value: "jarvis://kurzbefehl?e=ok"), .init(name: "x-cancel", value: "jarvis://kurzbefehl?e=abbruch"), .init(name: "x-error", value: "jarvis://kurzbefehl?e=fehler")]; return c.url }
    static func rueckmeldung(_ u: URL) -> String? { guard u.scheme == "jarvis", u.host() == "kurzbefehl" else { return nil }; switch URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "e" })?.value { case "ok": return "Erledigt."; case "abbruch": return "Du hast abgebrochen."; default: return "Der Kurzbefehl ging nicht. Heisst er genau so?" } }
}
