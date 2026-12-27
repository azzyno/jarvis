import Foundation
#if os(iOS)
import ActivityKit
struct GespraechAttribute: ActivityAttributes { struct ContentState: Codable, Hashable { var lage: String }; var beginn: Date }
/// Die Fahrt auf Sperrbildschirm, Dynamic Island und im CarPlay-Dashboard. Dafür braucht es keine Apple-Freigabe.
struct FahrtAttribute: ActivityAttributes { struct ContentState: Codable, Hashable { var ankunft: Date; var hinweis: String }; var ziel: String; var beginn: Date }
#endif

/// Kleine gemeinsame Ablage von App und Widgets
enum Ablage {
    struct Punkt: Codable, Equatable { var titel: String; var wann: Date? }
    static let gruppe = Bundle.main.object(forInfoDictionaryKey: "JarvisGruppe") as? String ?? "group.ch.jarvis.infinity"
    private static var d: UserDefaults? { UserDefaults(suiteName: gruppe) }
    static func schreibe(_ p: Punkt?) { d?.set(p.flatMap { try? JSONEncoder().encode($0) }, forKey: "naechstes") }
    static func lies() -> Punkt? { d?.data(forKey: "naechstes").flatMap { try? JSONDecoder().decode(Punkt.self, from: $0) } }
}
