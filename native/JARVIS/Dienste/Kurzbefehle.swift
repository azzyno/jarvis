import AppIntents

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
        AppShortcut(intent: TagIntent(), phrases: ["Plane meinen Tag mit \(.applicationName)", "\(.applicationName), wann muss ich los"], shortTitle: "Tag planen", systemImageName: "sunrise")
    }
}
