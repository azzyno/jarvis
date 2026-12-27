import AppIntents
import CoreLocation

/// «Hey Siri, frag JARVIS …», auch über AirPods und im Auto. Bei gesperrtem iPhone verlangt Siri zuerst Face ID, weil Antworten persönlich sein können.
struct FrageIntent: AppIntent {
    static let title: LocalizedStringResource = "JARVIS fragen"; static let description = IntentDescription("Stellt JARVIS eine Frage und liest die Antwort vor.")
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @Parameter(title: "Frage", requestValueDialog: "Ja, Boss?") var frage: String
    @MainActor func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog { let a = try await Kern.eins.denke(frage).text; return .result(value: a, dialog: IntentDialog(stringLiteral: a)) }
}
struct AuftragIntent: AppIntent {
    static let title: LocalizedStringResource = "JARVIS einen Auftrag geben"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @Parameter(title: "Auftrag", requestValueDialog: "Was soll ich erledigen?") var auftrag: String
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: IntentDialog(stringLiteral: try await Kern.eins.denke("Starte dieses Vorhaben: " + auftrag).text)) }
}
struct TagIntent: AppIntent {
    static let title: LocalizedStringResource = "Meinen Tag planen"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: IntentDialog(stringLiteral: try await Kern.eins.denke("Plane meinen nächsten Tag. Wann muss ich aufstehen und losfahren?").text)) }
}
struct FahrtIntent: AppIntent {
    static let title: LocalizedStringResource = "Losfahren"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { .result(dialog: IntentDialog(stringLiteral: try await Kern.eins.denke("Ich fahre los").text)) }
}
struct AufgabeIntent: AppIntent {
    static let title: LocalizedStringResource = "Aufgabe für JARVIS"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @Parameter(title: "Aufgabe", requestValueDialog: "Woran soll ich denken?") var text: String; @Parameter(title: "Wann") var wann: Date?
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { Kern.eins.neueAufgabe(text, wann.map { $0.timeIntervalSince1970 * 1000 }); return .result(dialog: "Notiert.") }
}
/// Ohne Sprachmodell: direkt aus den Akten, auch über AirPods
struct FristenIntent: AppIntent {
    static let title: LocalizedStringResource = "Was ist fällig?"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    /// Rein, unit-getestet
    static func satz(_ L: [Wert]) -> String { let T = L.prefix(4).map { "\($0.titel.s): \($0.text.s)" }; return T.isEmpty ? "Nichts ist fällig." : (L.count == 1 ? "Eine Sache. " : "\(L.count) Sachen. ") + T.joined(separator: " ") }
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { let r = try await Kern.eins.server.tu("akte", ["tun": .text("fristen")]); return .result(dialog: IntentDialog(stringLiteral: Self.satz(r.fristen.l))) }
}
/// Was die Agenten selbst erledigt haben und was den Boss braucht, vom Server gerechnet
struct LageIntent: AppIntent {
    static let title: LocalizedStringResource = "Was braucht mich?"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresLocalDeviceAuthentication
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { let r = try await Kern.eins.server.tu("bericht"); return .result(dialog: IntentDialog(stringLiteral: r.text.da ? r.text.s : "Nichts braucht dich gerade.")) }
}
/// Wo das Auto steht. Nur auf diesem iPhone, nur der letzte Platz, kein Verlauf.
struct Parkplatz: Codable, Equatable { var lat, lon: Double; var am: Date; var name: String
    static var letzter: Parkplatz? { get { UserDefaults.standard.data(forKey: "parkplatz").flatMap { try? JSONDecoder().decode(Self.self, from: $0) } } set { UserDefaults.standard.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "parkplatz") } }
    /// Rein, unit-getestet
    static func satz(_ p: Parkplatz?, meter: Double?, jetzt: Date = Date()) -> String { guard let p else { return "Ich weiss nicht, wo dein Auto steht. Sag mir beim Aussteigen «Parkplatz merken»." }; let z = Int(jetzt.timeIntervalSince(p.am) / 60), seit = z < 60 ? "seit \(max(1, z)) Minuten" : z < 1440 ? "seit \(z / 60) Stunden" : "seit \(z / 1440) Tagen"; let weg = meter.map { $0 < 30 ? " Du stehst fast davor." : " Das sind \(Int(($0 / 10).rounded()) * 10) Meter, gut \(max(1, Int($0 / 75))) Minuten zu Fuss." } ?? ""; return "Dein Auto steht \(p.name.isEmpty ? "am gemerkten Platz" : "bei \(p.name)"), \(seit).\(weg)" } }
/// Als Automation «Wenn CarPlay getrennt wird»: Platz merken, Fahrt beenden
struct ParkIntent: AppIntent {
    static let title: LocalizedStringResource = "Parkplatz merken"; static let description = IntentDescription("Merkt sich, wo dein Auto steht, und beendet die Fahrt. Gut als Automation, wenn CarPlay getrennt wird.")
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { Fahrtanzeige.ende(); let o = await Kern.eins.wo.genau(), z = Fahrt.eins.ziel; if let o { let nah = z.map { CLLocation(latitude: $0.lat, longitude: $0.lon).distance(from: CLLocation(latitude: o.lat, longitude: o.lon)) < 600 } ?? false; Parkplatz.letzter = .init(lat: o.lat, lon: o.lon, am: Date(), name: nah ? z!.name : "") } else if let z { Parkplatz.letzter = .init(lat: z.lat, lon: z.lon, am: Date(), name: z.name) } else { return .result(dialog: "Ich kenne deinen Standort gerade nicht. Öffne mich kurz und versuch es nochmals.") }; return .result(dialog: "Gemerkt.") }
}
struct AutoIntent: AppIntent {
    static let title: LocalizedStringResource = "Wo steht mein Auto?"; static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog { let p = Parkplatz.letzter, hier = await Kern.eins.wo.genau(), m = hier.flatMap { o in p.map { CLLocation(latitude: $0.lat, longitude: $0.lon).distance(from: CLLocation(latitude: o.lat, longitude: o.lon)) } }; return .result(dialog: IntentDialog(stringLiteral: Parkplatz.satz(p, meter: m))) }
}
struct GespraechIntent: AppIntent {
    static let title: LocalizedStringResource = "Mit JARVIS sprechen"; static let openAppWhenRun = true
    @MainActor func perform() async throws -> some IntentResult { await Kern.eins.charon.start(); return .result() }
}
struct Kurzbefehle: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: FrageIntent(), phrases: ["Frag \(.applicationName)", "\(.applicationName) fragen"], shortTitle: "Fragen", systemImageName: "questionmark.bubble")
        AppShortcut(intent: GespraechIntent(), phrases: ["Sprich mit \(.applicationName)", "Weck \(.applicationName)"], shortTitle: "Sprechen", systemImageName: "waveform")
        AppShortcut(intent: AuftragIntent(), phrases: ["Gib \(.applicationName) einen Auftrag", "Auftrag für \(.applicationName)"], shortTitle: "Auftrag", systemImageName: "checklist")
        AppShortcut(intent: AufgabeIntent(), phrases: ["Aufgabe für \(.applicationName)"], shortTitle: "Aufgabe", systemImageName: "circle.badge.plus")
        AppShortcut(intent: FahrtIntent(), phrases: ["Ich fahre los mit \(.applicationName)", "\(.applicationName), ich fahre los"], shortTitle: "Losfahren", systemImageName: "car")
        AppShortcut(intent: FristenIntent(), phrases: ["Was ist fällig bei \(.applicationName)", "Frag \(.applicationName), was fällig ist"], shortTitle: "Fälliges", systemImageName: "calendar.badge.exclamationmark")
        AppShortcut(intent: LageIntent(), phrases: ["Was braucht mich, \(.applicationName)", "Lagebericht von \(.applicationName)"], shortTitle: "Lage", systemImageName: "exclamationmark.bubble")
        AppShortcut(intent: ParkIntent(), phrases: ["Parkplatz merken mit \(.applicationName)"], shortTitle: "Parkplatz merken", systemImageName: "parkingsign")
        AppShortcut(intent: AutoIntent(), phrases: ["Wo steht mein Auto, \(.applicationName)", "Frag \(.applicationName), wo mein Auto steht"], shortTitle: "Mein Auto", systemImageName: "car.side")
        AppShortcut(intent: TagIntent(), phrases: ["Plane meinen Tag mit \(.applicationName)", "\(.applicationName), wann muss ich los"], shortTitle: "Tag planen", systemImageName: "sunrise")
    }
}
