import CryptoKit
import SwiftUI
import Translation
#if BILDMODELL && !targetEnvironment(simulator)
import BonsaiEngine
#endif

/// Das Bildmodell auf dem iPhone: Bonsai Image 4B (Apache 2.0). Einmal laden, danach ohne Netz. Nichts, was der Boss beschreibt, verlässt dafür das Gerät.
@MainActor @Observable final class BildLager {
    enum Stand: Equatable { case fehlt, laedt(Double), bereit, fehler(String) }
    struct Datei: Codable, Equatable { let pfad: String; let groesse: Int; let sha: String?; let quelle: URL }
    static let eins = BildLager()
    /// Fester Stand des Modells. So bekommt er genau das, was geprüft ist, und keine spätere Änderung.
    nonisolated static let repo = "prism-ml/bonsai-image-ternary-4B-mlx-2bit", fassung = "2c24c81b934a658ba5590cf39088ba929985b4a8", teile = ["transformer-packed-mflux/", "text_encoder-mlx-4bit/", "tokenizer/"]
    nonisolated static let vae = Datei(pfad: "vae.safetensors", groesse: 55_910_611, sha: "b8bc0f15841c4df07467f4122b382360c913dd86125788ed2f2b83370b383398", quelle: URL(string: "https://github.com/duration-ai/bonsai-image-ios/releases/download/v0.1.0/vae.safetensors")!)
    nonisolated static var ordner: URL { URL.applicationSupportDirectory.appending(path: "Bildmodell") }
    /// Kann dieses Gerät malen? Das Modell braucht in der Spitze gut vier Gigabyte.
    nonisolated static var geraet: String? {
        #if targetEnvironment(simulator)
        return "Malen geht nur auf dem echten iPhone, nicht in der Vorschau."
        #elseif !BILDMODELL
        return "Diese Fassung wurde ohne Bildmodell gebaut."
        #else
        return ProcessInfo.processInfo.physicalMemory > 7_500_000_000 ? nil : "Dieses iPhone hat dafür zu wenig Speicher. Nötig sind acht Gigabyte, also ein iPhone 15 Pro oder neuer."
        #endif
    }
    private(set) var stand: Stand; private var lauf: Task<Void, Never>?
    init() { stand = FileManager.default.fileExists(atPath: Self.ordner.appending(path: "fertig").path) ? .bereit : .fehlt }

    /// Dateiliste des festen Standes lesen. Rein, unit-getestet.
    nonisolated static func liste(_ d: Data) -> [Datei] {
        guard let w = Wert.lies(d) else { return [] }
        return w.l.compactMap { x in let p = x.path.s; guard x.type.s == "file", teile.contains(where: p.hasPrefix), !p.contains(".."), let g = x.size.n, let u = URL(string: "https://huggingface.co/\(repo)/resolve/\(fassung)/\(p)") else { return nil }; return Datei(pfad: p, groesse: Int(g), sha: x.lfs.oid.da ? x.lfs.oid.s : nil, quelle: u) } + [vae]
    }
    func lade() {
        guard lauf == nil, stand != .bereit else { return }; stand = .laedt(0); UIApplication.shared.isIdleTimerDisabled = true
        lauf = Task { do { try await hole(); stand = .bereit; Haptik.fertig() } catch is CancellationError { stand = .fehlt } catch { stand = .fehler((error as? Fehler)?.errorDescription ?? "Das Laden brach ab. Ich mache dort weiter, wo ich war.") }; lauf = nil; UIApplication.shared.isIdleTimerDisabled = false }
    }
    func stopp() { lauf?.cancel() }
    func loesche() { stopp(); try? FileManager.default.removeItem(at: Self.ordner); stand = .fehlt }

    private func hole() async throws {
        let k = URLSessionConfiguration.default; k.allowsExpensiveNetworkAccess = false; k.allowsConstrainedNetworkAccess = false; k.waitsForConnectivity = true; k.timeoutIntervalForResource = 4 * 3600; let netz = URLSession(configuration: k), fm = FileManager.default
        let (d, a) = try await netz.data(from: URL(string: "https://huggingface.co/api/models/\(Self.repo)/tree/\(Self.fassung)?recursive=true")!); guard (a as? HTTPURLResponse)?.statusCode == 200 else { throw Fehler.server("Die Quelle des Bildmodells antwortet gerade nicht.") }
        let L = Self.liste(d), ganz = L.reduce(0) { $0 + $1.groesse }; guard L.count > 4, ganz > 3_000_000_000 else { throw Fehler.server("Das Bildmodell sieht anders aus als erwartet. Ich lade es darum nicht.") }
        try fm.createDirectory(at: Self.ordner, withIntermediateDirectories: true); var ort = Self.ordner, r = URLResourceValues(); r.isExcludedFromBackup = true; try? ort.setResourceValues(r)
        let frei = (try? Self.ordner.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage) ?? .max, fehlt = L.filter { !Self.da($0) }.reduce(0) { $0 + $1.groesse }; guard frei > Int64(fehlt) + 1_500_000_000 else { throw Fehler.server("Auf dem iPhone fehlen dafür rund \((Int64(fehlt) + 1_500_000_000 - frei) / 1_000_000_000 + 1) Gigabyte.") }
        var fertig = 0
        for f in L { try Task.checkCancellation(); if Self.da(f) { fertig += f.groesse; stand = .laedt(Double(fertig) / Double(ganz)); continue }
            let ziel = Self.ordner.appending(path: f.pfad), rest = ziel.appendingPathExtension("rest"); try fm.createDirectory(at: ziel.deletingLastPathComponent(), withIntermediateDirectories: true); let zuschauer = Zuschauer(), vor = fertig
            let uhr = Task { while !Task.isCancelled { try? await Task.sleep(for: .milliseconds(400)); if let n = zuschauer.geladen { stand = .laedt(Double(vor + Int(n)) / Double(ganz)) } } }; defer { uhr.cancel() }
            do { let (tmp, a) = if let halb = try? Data(contentsOf: rest) { try await netz.download(resumeFrom: halb, delegate: zuschauer) } else { try await netz.download(from: f.quelle, delegate: zuschauer) }; try? fm.removeItem(at: rest)
                guard [200, 206].contains((a as? HTTPURLResponse)?.statusCode ?? 0) else { throw Fehler.server("Die Quelle des Bildmodells antwortet gerade nicht.") }; if let s = f.sha { guard try await Self.pruefsumme(tmp) == s else { throw Fehler.server("Ein Teil kam beschädigt an. Versuch es nochmals.") } }; try? fm.removeItem(at: ziel); try fm.moveItem(at: tmp, to: ziel)
            } catch { if let h = (error as NSError).userInfo[NSURLSessionDownloadTaskResumeData] as? Data { try? h.write(to: rest) }; throw error }
            fertig += f.groesse }
        try Data().write(to: Self.ordner.appending(path: "fertig"))
    }
    nonisolated private static func da(_ f: Datei) -> Bool { ((try? FileManager.default.attributesOfItem(atPath: ordner.appending(path: f.pfad).path))?[.size] as? NSNumber)?.intValue == f.groesse }
    nonisolated static func pruefsumme(_ u: URL) async throws -> String { try await Task.detached { let h = try FileHandle(forReadingFrom: u); defer { try? h.close() }; var s = SHA256(); while let d = try h.read(upToCount: 8 << 20), !d.isEmpty { s.update(data: d); try Task.checkCancellation() }; return s.finalize().map { String(format: "%02x", $0) }.joined() }.value }
}
private final class Zuschauer: NSObject, URLSessionTaskDelegate, @unchecked Sendable { private var t: URLSessionTask?; var geladen: Int64? { t?.countOfBytesReceived }; func urlSession(_ session: URLSession, didCreateTask task: URLSessionTask) { t = task } }

@MainActor @Observable final class Maler {
    enum Format: String, CaseIterable, Identifiable {
        case quadrat = "Cover", hoch = "Story", quer = "Bildschirm"
        var id: String { rawValue }
        var masse: (Int, Int) { switch self { case .quadrat: (512, 512); case .hoch: (448, 768); case .quer: (768, 448) } }
        var seiten: CGFloat { let m = masse; return CGFloat(m.0) / CGFloat(m.1) }
        /// Punkte. Dreifach gerechnet ergibt das die Datei.
        var flaeche: CGSize { switch self { case .quadrat: CGSize(width: 1000, height: 1000); case .hoch: CGSize(width: 360, height: 640); case .quer: CGSize(width: 640, height: 360) } }
    }
    private(set) var malt = false; private(set) var schritt = ""; private(set) var anteil = 0.0; private(set) var fehler: String?; var bild: UIImage?
    func male(_ wunsch: String, _ f: Format) async {
        guard !malt else { return }; if ProcessInfo.processInfo.thermalState == .critical { fehler = "Das iPhone ist gerade zu heiss. Lass es kurz liegen."; return }; malt = true; fehler = nil; anteil = 0; schritt = "Ich denke mich hinein"; UIApplication.shared.isIdleTimerDisabled = true; defer { malt = false; UIApplication.shared.isIdleTimerDisabled = false }
        let t = await Self.englisch(wunsch)
        #if BILDMODELL && !targetEnvironment(simulator)
        let (b, h) = f.masse, samen = UInt64.random(in: 0...UInt64(UInt32.max)), ordner = BildLager.ordner.path
        do {
            let r: (Data, Int, Int) = try await withCheckedThrowingContinuation { k in DispatchQueue.global(qos: .userInitiated).async { do { let p = BonsaiPipeline(modelDir: ordner); guard p.weightsPresent() else { throw Fehler.server("Das Bildmodell ist unvollständig. Lösch es und lade es neu.") }; let o = try p.generate(prompt: t, height: h, width: b, steps: 4, seed: samen) { ph, a in Task { @MainActor in self.anteil = a; self.schritt = switch ph { case .encoding: "Ich denke mich hinein"; case .denoising: "Ich male"; default: "Letzte Schicht" } } }; k.resume(returning: (o.rgb, o.width, o.height)) } catch { k.resume(throwing: error) } } }
            guard let u = Self.zuBild(r.0, r.1, r.2) else { throw Fehler.server("Das Bild liess sich nicht zusammensetzen.") }; bild = u; Haptik.fertig()
        } catch { fehler = (error as? Fehler)?.errorDescription ?? "Das Malen ist misslungen." }
        #else
        _ = t; fehler = BildLager.geraet
        #endif
    }
    /// Das Modell versteht Englisch am besten. Übersetzt wird auf dem Gerät von Apple, sonst bleibt der Satz, wie er ist.
    nonisolated static func englisch(_ t: String) async -> String { let de = Locale.Language(identifier: "de"), en = Locale.Language(identifier: "en"); guard await LanguageAvailability().status(from: de, to: en) == .installed else { return t }; return (try? await TranslationSession(installedSource: de, target: en).translate(t).targetText) ?? t }
    nonisolated static func zuBild(_ rgb: Data, _ b: Int, _ h: Int) -> UIImage? { guard b > 0, h > 0, rgb.count == b * h * 3, let p = CGDataProvider(data: rgb as CFData), let c = CGImage(width: b, height: h, bitsPerComponent: 8, bitsPerPixel: 24, bytesPerRow: b * 3, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.none.rawValue), provider: p, decode: nil, shouldInterpolate: true, intent: .defaultIntent) else { return nil }; return UIImage(cgImage: c) }
}
