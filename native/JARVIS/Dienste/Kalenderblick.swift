import EventKit
import Foundation

/// Der Kalender des iPhones, mit allem, was darin steht: iCloud, Google, Outlook, Geschäft. Ein Ja genügt, kein Passwort. JARVIS liest nur, die Termine der nächsten zwei Wochen gehen verschlüsselt an seinen eigenen Server.
@MainActor enum Kalenderblick {
    static let lager = EKEventStore()
    static var darf: Bool { EKEventStore.authorizationStatus(for: .event) == .fullAccess }
    static var an: Bool { get { UserDefaults.standard.bool(forKey: "kalenderblick") } set { UserDefaults.standard.set(newValue, forKey: "kalenderblick") } }
    private static var zuletzt = Date.distantPast
    /// Eine Zeile je Termin, wie der Kurzbefehl sie schickt. Rein, geprüft.
    nonisolated static func zeile(_ titel: String, _ a: Date, _ b: Date, _ ort: String?) -> String { let f = ISO8601DateFormatter(); f.timeZone = TimeZone(identifier: "Europe/Zurich"); func s(_ t: String) -> String { t.replacingOccurrences(of: "¦", with: "|").components(separatedBy: .newlines).joined(separator: " ").trimmingCharacters(in: .whitespaces) }; return [s(titel).isEmpty ? "Termin" : String(s(titel).prefix(160)), f.string(from: a), f.string(from: b), String(s(ort ?? "").prefix(200))].joined(separator: " ¦ ") }
    static func verbinde(_ server: Server) async throws -> Int { guard try await lager.requestFullAccessToEvents() else { throw Fehler.server("Du hast den Kalender nicht freigegeben. Das geht in den Einstellungen unter JARVIS.") }; an = true; zuletzt = .distantPast; return try await sende(server) ?? 0 }
    @discardableResult static func sende(_ server: Server) async throws -> Int? { guard an, darf, server.sitzung() != nil, Date().timeIntervalSince(zuletzt) > 900 else { return nil }; let j = Date(), L = lager.events(matching: lager.predicateForEvents(withStart: j, end: j.addingTimeInterval(14 * 86400), calendars: nil)).filter { $0.status != .canceled }.prefix(150).map { zeile($0.title ?? "", $0.startDate, $0.isAllDay ? $0.startDate.addingTimeInterval(max(86400, ($0.endDate.timeIntervalSince($0.startDate) / 86400).rounded(.up) * 86400)) : $0.endDate, $0.location) }; let r = try await server.tu("kalender-handy", ["text": .text(L.joined(separator: "\n"))]); zuletzt = j; return Int(r.termine.n ?? 0) }
}
