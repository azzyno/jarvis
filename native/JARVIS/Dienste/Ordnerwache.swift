import Foundation
import Observation

/// Ein Ordner aus der App Dateien, den der Boss freigibt: iCloud Drive, Dropbox, Google Drive oder das iPhone selbst. Apples offizieller Weg, ohne Anmeldung bei JARVIS.
/// JARVIS sieht nur diese Ordner, schlägt Neues zum Ablegen vor und ändert darin nichts.
@MainActor @Observable final class Ordnerwache {
    static let eins = Ordnerwache(); private(set) var ordner: [String] = []; private(set) var neu: [URL] = []; @ObservationIgnored private let ablage: UserDefaults; @ObservationIgnored private var offen: [URL] = []
    init(ablage: UserDefaults = .standard) { self.ablage = ablage; ordner = marken.keys.sorted() }
    private var marken: [String: Data] { get { ablage.dictionary(forKey: "ordner") as? [String: Data] ?? [:] } set { ablage.set(newValue, forKey: "ordner"); ordner = newValue.keys.sorted() } }
    private var gesehen: Set<String> { get { Set(ablage.stringArray(forKey: "ordner-gesehen") ?? []) } set { ablage.set(Array(newValue).suffix(3000).map { $0 }, forKey: "ordner-gesehen") } }
    /// alles: auch was schon drin liegt vorschlagen, sonst nur künftige Dateien
    func verbinde(_ u: URL, alles: Bool = false) throws { let darf = u.startAccessingSecurityScopedResource(); defer { if darf { u.stopAccessingSecurityScopedResource() } }; var m = marken; m[u.lastPathComponent] = try u.bookmarkData(); marken = m; if !alles { gesehen.formUnion(Self.inhalt(u).map(Self.kennung)) }; schaue() }
    func trenne(_ n: String) { var m = marken; m[n] = nil; marken = m; schaue() }
    func schaue() { offen.forEach { $0.stopAccessingSecurityScopedResource() }; offen = []; var L: [URL] = [], m = marken; for (n, d) in m { var alt = false; guard let u = try? URL(resolvingBookmarkData: d, bookmarkDataIsStale: &alt) else { continue }; if u.startAccessingSecurityScopedResource() { offen.append(u) }; if alt, let f = try? u.bookmarkData() { m[n] = f }; L += Self.inhalt(u).filter { !gesehen.contains(Self.kennung($0)) } }; marken = m; neu = L }
    func erledigt(_ u: URL) { gesehen.insert(Self.kennung(u)); neu.removeAll { $0 == u } }
    nonisolated static let arten: Set<String> = ["pdf", "jpg", "jpeg", "png", "heic"]
    /// Dokumente im Ordner und eine Ebene tiefer, neueste zuerst, höchstens 200. Nur in iCloud Liegendes wird angefordert und beim nächsten Mal gezeigt.
    nonisolated static func inhalt(_ u: URL) -> [URL] {
        let k: [URLResourceKey] = [.isDirectoryKey, .contentModificationDateKey, .fileSizeKey, .ubiquitousItemDownloadingStatusKey]; var L: [(URL, Date)] = []; func lies(_ o: URL, _ tief: Int) { for f in (try? FileManager.default.contentsOfDirectory(at: o, includingPropertiesForKeys: k, options: [.skipsHiddenFiles])) ?? [] { let w = try? f.resourceValues(forKeys: Set(k)); if w?.isDirectory == true { if tief < 1 { lies(f, tief + 1) }; continue }; guard arten.contains(f.pathExtension.lowercased()), (w?.fileSize ?? 0) < 40_000_000 else { continue }; if let s = w?.ubiquitousItemDownloadingStatus, s == .notDownloaded { try? FileManager.default.startDownloadingUbiquitousItem(at: f); continue }; L.append((f, w?.contentModificationDate ?? .distantPast)) } }
        lies(u, 0); return L.sorted { $0.1 > $1.1 }.prefix(200).map(\.0)
    }
    nonisolated static func kennung(_ u: URL) -> String { let w = try? u.resourceValues(forKeys: [.fileSizeKey]); return "\(u.lastPathComponent)|\(w?.fileSize ?? 0)" }
}
