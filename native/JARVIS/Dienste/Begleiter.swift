import ActivityKit
import AVFoundation
import BackgroundTasks
import UIKit
import UserNotifications
import WatchConnectivity
import WidgetKit

@MainActor enum Haptik {
    private static let weich = UIImpactFeedbackGenerator(style: .soft), fest = UIImpactFeedbackGenerator(style: .rigid), meldung = UINotificationFeedbackGenerator()
    static func beginn() { fest.impactOccurred(intensity: 0.7) }
    static func reise() { weich.impactOccurred(intensity: 0.9) }
    static func fertig() { meldung.notificationOccurred(.success) }
    static func nein() { meldung.notificationOccurred(.warning) }
}

/// Mitteilungen, die das iPhone selbst plant: Sie kommen ohne Server und ohne bezahltes Konto. Echte Push-Mitteilungen des Servers brauchen von Apple eine Berechtigung, die es nur im bezahlten Programm gibt.
enum Erinnerung {
    static let auffrischen = (Bundle.main.object(forInfoDictionaryKey: "BGTaskSchedulerPermittedIdentifiers") as? [String])?.first ?? "ch.jarvis.infinity.auffrischen"
    static func erlaube() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false }
    static func weg(_ id: String) { UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id]) }
    static func plane(_ a: Aufgabe) { weg(a.id); guard !a.ok, let w = a.wann, w > Date() else { return }; let i = UNMutableNotificationContent(); i.title = "JARVIS"; i.body = a.text; i.sound = .default; i.interruptionLevel = .timeSensitive; i.categoryIdentifier = "aufgabe"; UNUserNotificationCenter.current().add(.init(identifier: a.id, content: i, trigger: UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: w), repeats: false))) }
    static func melde(_ id: String, _ titel: String, _ text: String) { let i = UNMutableNotificationContent(); i.title = titel; i.body = text; i.sound = .default; UNUserNotificationCenter.current().add(.init(identifier: id, content: i, trigger: nil)) }
    /// iOS weckt die App von Zeit zu Zeit. Dann holt sie, was die Agenten gefunden haben, und meldet nur Neues und Wichtiges.
    static func planeHintergrund() { let r = BGAppRefreshTaskRequest(identifier: auffrischen); r.earliestBeginDate = Date(timeIntervalSinceNow: 30 * 60); try? BGTaskScheduler.shared.submit(r) }
    static func pruefe(_ s: Server = Server()) async { guard s.sitzung() != nil, let w = try? await s.tu("leitung", frist: 20) else { return }; var alt = Set(UserDefaults.standard.stringArray(forKey: "gemeldet") ?? []); for b in w.befunde.l where (b.prio.n ?? 0) >= 7 && b.status.s != "erledigt" { let id = "b" + b.id.s; if alt.insert(id).inserted { melde(id, b.agent.da ? "JARVIS · " + b.agent.s : "JARVIS", b.titel.s) } }; UserDefaults.standard.set(Array(alt.suffix(200)), forKey: "gemeldet") }
}

/// Der nächste Punkt für Sperrbildschirm und Uhr. Liegt nur in der gemeinsamen Ablage der eigenen Apps und wird auf dem gesperrten iPhone verdeckt.
enum Schaufenster { static func zeige(_ a: Aufgabe?) { Ablage.schreibe(a.map { .init(titel: $0.text, wann: $0.wann) }); WidgetCenter.shared.reloadAllTimelines() } }

/// Gibt der eigenen Uhr die Sitzung über die von Apple verschlüsselte Verbindung
final class Uhrdraht: NSObject, WCSessionDelegate {
    static let eins = Uhrdraht()
    static func start() { guard WCSession.isSupported() else { return }; WCSession.default.delegate = eins; WCSession.default.activate() }
    static func teile() { guard WCSession.isSupported(), WCSession.default.activationState == .activated, WCSession.default.isPaired else { return }; try? WCSession.default.updateApplicationContext(["sitzung": Schluesselbund.lies("sitzung") ?? "", "am": Date().timeIntervalSince1970]) }
    func session(_ s: WCSession, activationDidCompleteWith a: WCSessionActivationState, error: Error?) { Self.teile() }
    func sessionDidBecomeInactive(_ s: WCSession) {}
    func sessionDidDeactivate(_ s: WCSession) { s.activate() }
}

@MainActor final class Lautsprecher: NSObject, AVAudioPlayerDelegate {
    private let p: AVAudioPlayer; private var fertig: CheckedContinuation<Void, Never>?
    init?(_ d: Data) { guard let p = try? AVAudioPlayer(data: d) else { return nil }; self.p = p; super.init(); p.delegate = self }
    func spiele() async { try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers]); try? AVAudioSession.sharedInstance().setActive(true); await withCheckedContinuation { c in fertig = c; if !p.play() { c.resume(); fertig = nil } }; try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    func stopp() { p.stop(); fertig?.resume(); fertig = nil }
    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) { Task { @MainActor in self.fertig?.resume(); self.fertig = nil } }
}

/// Die laufende Fahrt. Steht auf dem Sperrbildschirm, in der Dynamic Island und im Auto im CarPlay-Dashboard.
@MainActor enum Fahrtanzeige {
    private static var lauf: Activity<FahrtAttribute>?
    static func hinweis(parken: String?, naechstes: Ablage.Punkt?, ankunft: Date) -> String { if let w = naechstes?.wann, let t = naechstes?.titel, w > ankunft.addingTimeInterval(-1800), w < ankunft.addingTimeInterval(4 * 3600) { let m = Int(w.timeIntervalSince(ankunft) / 60); return m < 0 ? "\(-m) Minuten zu spät für \(t)" : "\(m) Minuten Reserve bis \(t)" }; return parken.map { "Parken: \($0)" } ?? "" }
    static func start(ziel: String, ankunft: Date, parken: String?) { ende(); guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }; lauf = try? Activity.request(attributes: FahrtAttribute(ziel: ziel, beginn: Date()), content: .init(state: .init(ankunft: ankunft, hinweis: hinweis(parken: parken, naechstes: Ablage.lies(), ankunft: ankunft)), staleDate: ankunft.addingTimeInterval(900))) }
    static func ende() { lauf = nil; Task { for a in Activity<FahrtAttribute>.activities { await a.end(nil, dismissalPolicy: .immediate) } } }
}

/// Das Gespräch in der Dynamic Island: Zustand, Dauer, ein Tipp zum Beenden
@MainActor enum Insel {
    private static var lauf: Activity<GespraechAttribute>?
    static func setze(_ l: Charon.Lage) {
        let t: String? = switch l { case .aus: nil; case .verbindet: "Verbinde"; case .hoert: "Ich höre"; case .denkt: "Einen Moment"; case .spricht: "Ich spreche" }
        guard let t else { let a = lauf; lauf = nil; Task { await a?.end(nil, dismissalPolicy: .immediate) }; return }
        if let a = lauf { Task { await a.update(.init(state: .init(lage: t), staleDate: Date(timeIntervalSinceNow: 900))) } } else if ActivityAuthorizationInfo().areActivitiesEnabled { lauf = try? Activity.request(attributes: GespraechAttribute(beginn: Date()), content: .init(state: .init(lage: t), staleDate: Date(timeIntervalSinceNow: 900))) }
    }
}
