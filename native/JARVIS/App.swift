import BackgroundTasks
import SwiftUI
import UserNotifications

@main struct JarvisApp: App {
    @UIApplicationDelegateAdaptor(Bote.self) private var bote
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup { Haus().environment(bote.kern).preferredColorScheme(.dark).tint(.glut) }
            .onChange(of: phase) { _, p in if p == .active { bote.kern.imVordergrund() } else if p == .background { bote.kern.imHintergrund() } }
            .backgroundTask(.appRefresh(Erinnerung.auffrischen)) { await Erinnerung.pruefe(); Erinnerung.planeHintergrund() }
    }
}
@MainActor final class Bote: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    let kern = Kern.eins
    func application(_ a: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool { let m = UNUserNotificationCenter.current(); m.delegate = self; m.setNotificationCategories([.init(identifier: "aufgabe", actions: [.init(identifier: "erledigt", title: "Erledigt"), .init(identifier: "spaeter", title: "In einer Stunde")], intentIdentifiers: [])]); Uhrdraht.start(); return true }
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .sound] }
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async { let id = r.notification.request.identifier; if let a = kern.aufgaben.first(where: { $0.id == id }) { switch r.actionIdentifier { case "erledigt": kern.hake(a); case "spaeter": kern.loesche(a); kern.neueAufgabe(a.text, Date(timeIntervalSinceNow: 3600).timeIntervalSince1970 * 1000); default: kern.seite = .tag } } else if id.hasPrefix("b") { kern.seite = .agenten } }
}
extension Kern {
    static let eins: Kern = {
        #if DEBUG
        if Probenetz.an { let f = URL.temporaryDirectory.appending(path: "probe-\(UUID().uuidString).json"); let s = Speicher(datei: f); s.schreibe(.init(sperre: ProcessInfo.processInfo.arguments.contains("-gesperrt"))); return Kern(server: Probenetz.server(), speicher: s) }
        #endif
        return Kern()
    }()
}
