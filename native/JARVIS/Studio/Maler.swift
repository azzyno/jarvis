import CryptoKit
import NaturalLanguage
import os
import SwiftUI
import Translation
import Vision
#if BILDMODELL && !targetEnvironment(simulator)
import BonsaiEngine
#endif

/// Das Bildmodell auf dem iPhone: Bonsai Image 4B (Apache 2.0). Einmal laden, danach ohne Netz. Nichts, was der Boss beschreibt, verlässt dafür das Gerät.
@MainActor @Observable final class BildLager {
    enum Stand: Equatable { case fehlt, laedt(Double), bereit, fehler(String) }
    struct Datei: Codable, Equatable { let pfad: String; let groesse: Int; let sha: String?; let quelle: URL }
    static let eins = BildLager(fein: false)
    /// Dasselbe Bildmodell mit feineren Gewichten: FLUX.2 klein 4B, 6 Bit, Apache 2.0. Haut, Material und Schrift werden damit deutlich echter. Kommt zum Grundmodell dazu.
    static let feines = BildLager(fein: true)
    let fein: Bool
    nonisolated static let feinOrdner = "fein"
    nonisolated static let feinTeile = [("0.safetensors", 2_136_462_427, "9cec45e8b00d1be7d929aa3d27d384c4746e80f68c31b7375496c900d8857694"), ("1.safetensors", 1_012_473_195, "aa3faf9d66883008548b706c45782032615f3bfceb23febcfd066aade0a10b1c")].map { Datei(pfad: "\(feinOrdner)/\($0.0)", groesse: $0.1, sha: $0.2, quelle: URL(string: "https://huggingface.co/mflux-community/flux2-klein-4b-mflux-q6/resolve/b9c78289d309f4836bb18a34134e1b05f7e497f4/transformer/\($0.0)")!) }
    /// Gemessen auf einem Mac: Spitze 4,8 Gigabyte. Weniger frei heisst: lieber das Grundmodell, statt dass iOS die App beendet.
    nonisolated static let feinBraucht = 5_300_000_000
    nonisolated static func reichtFuerFein(_ frei: Int = Int(os_proc_available_memory())) -> Bool { frei >= feinBraucht }
    private var marke: URL { Self.ordner.appending(path: fein ? "fein-fertig" : "fertig") }
    /// Fester Stand des Modells. So bekommt er genau das, was geprüft ist, und keine spätere Änderung.
    nonisolated static let repo = "prism-ml/bonsai-image-ternary-4B-mlx-2bit", fassung = "2c24c81b934a658ba5590cf39088ba929985b4a8", teile = ["transformer-packed-mflux/", "text_encoder-mlx-4bit/", "tokenizer/", "vae/diffusion_pytorch_model"]
    /// Ohne ihn malt er aus Text, mit ihm auch nach einer Vorlage.
    nonisolated static var kodierer: String { ordner.appending(path: "vae/diffusion_pytorch_model.safetensors").path }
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
    init(fein: Bool) { self.fein = fein; stand = FileManager.default.fileExists(atPath: Self.ordner.appending(path: fein ? "fein-fertig" : "fertig").path) ? .bereit : .fehlt }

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
    func loesche() { stopp(); if fein { try? FileManager.default.removeItem(at: marke); try? FileManager.default.removeItem(at: Self.ordner.appending(path: Self.feinOrdner)) } else { Self.feines.loesche(); try? FileManager.default.removeItem(at: Self.ordner) }; stand = .fehlt }

    private func hole() async throws {
        let k = URLSessionConfiguration.default; k.allowsExpensiveNetworkAccess = false; k.allowsConstrainedNetworkAccess = false; k.waitsForConnectivity = true; k.timeoutIntervalForResource = 4 * 3600; let netz = URLSession(configuration: k), fm = FileManager.default
        let L: [Datei]; if fein { L = Self.feinTeile } else { let (d, a) = try await netz.data(from: URL(string: "https://huggingface.co/api/models/\(Self.repo)/tree/\(Self.fassung)?recursive=true")!); guard (a as? HTTPURLResponse)?.statusCode == 200 else { throw Fehler.server("Die Quelle des Bildmodells antwortet gerade nicht.") }
            L = Self.liste(d); guard L.count > 4, L.reduce(0, { $0 + $1.groesse }) > 3_000_000_000 else { throw Fehler.server("Das Bildmodell sieht anders aus als erwartet. Ich lade es darum nicht.") } }
        let ganz = L.reduce(0) { $0 + $1.groesse }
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
        try Data().write(to: marke)
    }
    nonisolated private static func da(_ f: Datei) -> Bool { ((try? FileManager.default.attributesOfItem(atPath: ordner.appending(path: f.pfad).path))?[.size] as? NSNumber)?.intValue == f.groesse }
    nonisolated static func pruefsumme(_ u: URL) async throws -> String { try await Task.detached { let h = try FileHandle(forReadingFrom: u); defer { try? h.close() }; var s = SHA256(); while let d = try h.read(upToCount: 8 << 20), !d.isEmpty { s.update(data: d); try Task.checkCancellation() }; return s.finalize().map { String(format: "%02x", $0) }.joined() }.value }
}
private final class Zuschauer: NSObject, URLSessionTaskDelegate, @unchecked Sendable { private var t: URLSessionTask?; var geladen: Int64? { t?.countOfBytesReceived }; func urlSession(_ session: URLSession, didCreateTask task: URLSessionTask) { t = task } }

@MainActor @Observable final class Maler {
    enum Format: String, CaseIterable, Identifiable {
        case quadrat = "1:1", portraet = "3:4", hoch = "9:16", quer = "16:9"
        var id: String { rawValue }
        var masse: (Int, Int) { switch self { case .quadrat: (512, 512); case .portraet: (480, 640); case .hoch: (432, 768); case .quer: (768, 432) } }
        /// Fein: gut doppelt so viele Punkte. Alles durch 16 teilbar.
        func masse(fein: Bool) -> (Int, Int) { guard fein else { return masse }; return switch self { case .quadrat: (768, 768); case .portraet: (672, 896); case .hoch: (576, 1024); case .quer: (1024, 576) } }
        var seiten: CGFloat { let m = masse; return CGFloat(m.0) / CGFloat(m.1) }
        /// Punkte. Dreifach gerechnet ergibt das die Datei.
        var flaeche: CGSize { switch self { case .quadrat: CGSize(width: 1000, height: 1000); case .portraet: CGSize(width: 600, height: 800); case .hoch: CGSize(width: 360, height: 640); case .quer: CGSize(width: 640, height: 360) } }
    }
    /// Auf diesem Gerät gemessen, nicht aus einem Bericht
    struct Messung: Codable, Equatable { let sekunden: Double; let spitzeMB, breite, hoehe, vorlagen: Int; let vorher, nachher: String; let am: Date
        var satz: String { "Auf diesem iPhone gemessen: \(Int(sekunden.rounded())) Sekunden für \(breite) mal \(hoehe) Punkte\(vorlagen > 0 ? " mit Vorlage" : ""), Speicherspitze \((Double(spitzeMB) / 1000).formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "de_CH")))) Gigabyte, Wärme vorher \(vorher), nachher \(nachher)." } }
    static var messungen: [Messung] { get { UserDefaults.standard.data(forKey: "malmessung").flatMap { try? JSONDecoder().decode([Messung].self, from: $0) } ?? [] } set { UserDefaults.standard.set(try? JSONEncoder().encode(Array(newValue.suffix(20))), forKey: "malmessung") } }
    static func waerme(_ s: ProcessInfo.ThermalState = ProcessInfo.processInfo.thermalState) -> String { switch s { case .nominal: "normal"; case .fair: "leicht erhöht"; case .serious: "hoch"; case .critical: "kritisch"; @unknown default: "unbekannt" } }
    private(set) var messung: Messung?
    /// Bilder, die hier aus blosser Beschreibung entstanden sind. Nur solche erfundenen Menschen dürfen in eine neue Szene, nie jemand aus einem Foto.
    private var erfunden: [UIImage] = []
    func istErfunden(_ u: UIImage) -> Bool { erfunden.contains { $0 === u } }
    nonisolated static func nenntPerson(_ t: String) -> Bool { let k = NLTagger(tagSchemes: [.nameType]); k.string = t; var ja = false; k.enumerateTags(in: t.startIndex ..< t.endIndex, unit: .word, scheme: .nameType, options: [.omitWhitespace, .omitPunctuation, .joinNames]) { a, _ in if a == .personalName { ja = true; return false }; return true }; return ja }
    /// Szenen, in die auch eine erfundene Figur nicht gesetzt wird. Rein, unit-getestet.
    nonisolated static func heikel(_ t: String) -> Bool { t.lowercased().range(of: "\\b(nackt\\w*|nude|naked|topless|sex\\w*|erot\\w*|porn\\w*|dessous|lingerie|unterwäsche|bikini|kind\\w*|child\\w*|baby|mädchen|jung(?:e|en)|girl|boy|teen\\w*|schüler\\w*|blut\\w*|leiche\\w*|suizid\\w*|selbstmord\\w*|waffe\\w*|pistole\\w*|gun)\\b", options: .regularExpression) != nil }
    /// Welches Modell gerade malt. Reicht der Speicher nicht, das kleine, und das steht dann dabei.
    private(set) var hinweis: String?
    private(set) var malt = false; private(set) var schritt = ""; private(set) var anteil = 0.0; private(set) var fehler: String?; var bild: UIImage?
    func male(_ wunsch: String, _ f: Format, fein: Bool = false, vorlagen: [UIImage] = [], stil: String = "") async {
        guard !malt else { return }; if ProcessInfo.processInfo.thermalState == .critical { fehler = "Das iPhone ist gerade zu heiss. Lass es kurz liegen."; return }; let figur = !vorlagen.isEmpty && vorlagen.allSatisfy(istErfunden); if figur, Self.heikel(wunsch) { fehler = "In so eine Szene setze ich die Figur nicht."; return }; for v in vorlagen where !istErfunden(v) { guard await Self.zeigtMenschen(v) else { continue }; fehler = "Auf der Vorlage ist ein Mensch. Bilder von echten Menschen verändere ich nicht. Nimm ein Produkt, einen Raum oder eine Landschaft."; return }; malt = true; fehler = nil; anteil = 0; hinweis = nil; schritt = "Ich denke mich hinein"; UIApplication.shared.isIdleTimerDisabled = true; defer { malt = false; UIApplication.shared.isIdleTimerDisabled = false }
        let t = Self.regeln(await Self.englisch(wunsch)) + stil
        #if BILDMODELL && !targetEnvironment(simulator)
        let (b, h) = f.masse(fein: fein), V = vorlagen.prefix(2).compactMap(Self.zuVorlage), vorher = Self.waerme(), start = Date(), samen = UInt64.random(in: 0...UInt64(UInt32.max)), wege = pfade()
        do {
            let r: (Data, Int, Int) = try await withCheckedThrowingContinuation { k in DispatchQueue.global(qos: .userInitiated).async { do { let p = BonsaiPipeline(paths: wege); guard p.weightsPresent() else { throw Fehler.server("Das Bildmodell ist unvollständig. Lösch es und lade es neu.") }; BonsaiPipeline.spitzeNeu(); let o = try p.generate(prompt: t, height: h, width: b, steps: 4, seed: samen, vorlagen: V, kodierer: BildLager.kodierer) { ph, a in Task { @MainActor in self.anteil = a; self.schritt = switch ph { case .encoding: "Ich denke mich hinein"; case .denoising: "Ich male"; default: "Letzte Schicht" } } }; k.resume(returning: (o.rgb, o.width, o.height)) } catch { k.resume(throwing: error) } } }
            let m = Messung(sekunden: Date().timeIntervalSince(start), spitzeMB: BonsaiPipeline.spitzeMB, breite: b, hoehe: h, vorlagen: V.count, vorher: vorher, nachher: Self.waerme(), am: Date()); messung = m; Self.messungen.append(m)
            guard let u = Self.zuBild(r.0, r.1, r.2) else { throw Fehler.server("Das Bild liess sich nicht zusammensetzen.") }; bild = u; if (vorlagen.isEmpty && !Self.nenntPerson(wunsch)) || figur { erfunden = (erfunden + [u]).suffix(6) }; Haptik.fertig()
        } catch { fehler = (error as? Fehler)?.errorDescription ?? "Das Malen ist misslungen." }
        #else
        _ = t; fehler = BildLager.geraet
        #endif
    }
    #if BILDMODELL && !targetEnvironment(simulator)
    private func pfade() -> BonsaiPipeline.Paths { var p = BonsaiPipeline.Paths(modelDir: BildLager.ordner.path); if BildLager.feines.stand == .bereit { if BildLager.reichtFuerFein() { p.transformer = BildLager.ordner.appending(path: BildLager.feinOrdner).path } else { hinweis = "Für das feine Modell ist gerade zu wenig Speicher frei. Dieses Bild kommt vom kleineren." } }; return p }
    #endif
    /// Nur die Stelle unter der Maske neu malen. Leerer Wunsch heisst entfernen. Gemalt wird ein Ausschnitt, eingesetzt in das Original mit voller Auflösung.
    func aendere(_ u: UIImage, maske: CGImage, wunsch: String) async -> UIImage? {
        guard !malt, let c = u.cgImage else { return nil }; fehler = nil; if ProcessInfo.processInfo.thermalState == .critical { fehler = "Das iPhone ist gerade zu heiss. Lass es kurz liegen."; return nil }; if await Self.zeigtMenschen(u) { fehler = "Auf dem Bild ist ein Mensch. Bilder von echten Menschen verändere ich nicht."; return nil }
        let bw = maske.width, bh = maske.height, g = CGSize(width: c.width, height: c.height), s = g.width / CGFloat(bw); guard let m = Retusche.grau(maske, bw, bh), let k = Retusche.kasten(m, bw, bh), let a = Retusche.ausschnitt(k.applying(.init(scaleX: s, y: s)), bild: g) else { fehler = "Wähl zuerst eine Stelle."; return nil }
        malt = true; anteil = 0; schritt = "Ich schaue mir die Umgebung an"; UIApplication.shared.isIdleTimerDisabled = true; defer { malt = false; UIApplication.shared.isIdleTimerDisabled = false }
        let t = wunsch.isEmpty ? "The empty background continues seamlessly here, same surface, same light, nothing in this place, photograph" : await Self.englisch(wunsch) + ", matching light and perspective, natural shadow, photograph"
        #if BILDMODELL && !targetEnvironment(simulator)
        let klein = a.feld.applying(.init(scaleX: 1 / s, y: 1 / s)); guard let teil = c.cropping(to: a.feld), let q = Self.rgb(UIImage(cgImage: teil), a.b, a.h), let mk = Retusche.grau(maske, a.b, a.h, feld: klein), let F = Flicken(bild: Vorlage(rgb: q, breite: a.b, hoehe: a.h), maske: Data(mk)) else { fehler = "Diesen Ausschnitt kann ich nicht bearbeiten."; return nil }
        let vorher = Self.waerme(), start = Date(), samen = UInt64.random(in: 0...UInt64(UInt32.max)), wege = pfade()
        do {
            let r: Data = try await withCheckedThrowingContinuation { w in DispatchQueue.global(qos: .userInitiated).async { do { let p = BonsaiPipeline(paths: wege); guard p.weightsPresent() else { throw Fehler.server("Das Bildmodell ist unvollständig. Lösch es und lade es neu.") }; BonsaiPipeline.spitzeNeu(); let o = try p.generate(prompt: t, height: a.h, width: a.b, steps: 4, seed: samen, kodierer: BildLager.kodierer, flicken: F) { ph, x in Task { @MainActor in self.anteil = x; self.schritt = switch ph { case .encoding: "Ich denke mich hinein"; case .denoising: "Ich male die Stelle"; default: "Ich setze sie ein" } } }; w.resume(returning: F.angleichen(o.rgb)) } catch { w.resume(throwing: error) } } }
            let x = Messung(sekunden: Date().timeIntervalSince(start), spitzeMB: BonsaiPipeline.spitzeMB, breite: a.b, hoehe: a.h, vorlagen: 1, vorher: vorher, nachher: Self.waerme(), am: Date()); messung = x; Self.messungen.append(x)
            guard let neu = Self.zuBild(r, a.b, a.h)?.cgImage, let mb = Retusche.grauBild(mk, a.b, a.h), let e = Retusche.setzeEin(neu, in: c, feld: a.feld, maske: mb) else { throw Fehler.server("Das Bild liess sich nicht zusammensetzen.") }; Haptik.fertig(); return e
        } catch { fehler = (error as? Fehler)?.errorDescription ?? "Das Ändern ist misslungen."; return nil }
        #else
        _ = t; fehler = BildLager.geraet; return nil
        #endif
    }
    nonisolated static func rgb(_ u: UIImage, _ b: Int, _ h: Int) -> Data? { guard let c = u.cgImage else { return nil }; var r = [UInt8](repeating: 0, count: b * h * 4); let ok = r.withUnsafeMutableBytes { p -> Bool in guard let x = CGContext(data: p.baseAddress, width: b, height: h, bitsPerComponent: 8, bytesPerRow: b * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }; x.interpolationQuality = .high; x.draw(c, in: .init(x: 0, y: 0, width: b, height: h)); return true }; guard ok else { return nil }; var o = Data(capacity: b * h * 3); for i in 0 ..< b * h { o.append(contentsOf: r[(i * 4) ..< (i * 4 + 3)]) }; return o }
    /// Was solche Modelle gern falsch machen, steht gleich im Auftrag: Schriftzüge auf Autos, sichtbare Studiotechnik, glatte Haut. Rein, unit-getestet.
    nonisolated static func regeln(_ t: String) -> String { let k = t.lowercased(); var L: [String] = []; if k.range(of: "\\b(car|audi|bmw|mercedes|vehicle|van|truck|estate)\\b", options: .regularExpression) != nil { L.append("smooth undamaged bodywork without added lettering, blank licence plate, correct wheels") }; if k.range(of: "\\b(man|woman|person|people|portrait|face|girl|boy|barber|hairdresser)\\b", options: .regularExpression) != nil { L.append("natural skin with visible texture, correct hands and natural proportions") }; if k.range(of: "\\b(product|bottle|jar|can|package|perfume|shampoo)\\b", options: .regularExpression) != nil { L.append("one single object, no studio equipment visible, blank label") }; return L.isEmpty ? t : t + ", " + L.joined(separator: ", ") }
    /// Das Modell versteht Englisch am besten. Übersetzt wird auf dem Gerät von Apple, sonst bleibt der Satz, wie er ist.
    nonisolated static func englisch(_ t: String) async -> String { let de = Locale.Language(identifier: "de"), en = Locale.Language(identifier: "en"); guard await LanguageAvailability().status(from: de, to: en) == .installed else { return t }; return (try? await TranslationSession(installedSource: de, target: en).translate(t).targetText) ?? t }
    nonisolated static func zuBild(_ rgb: Data, _ b: Int, _ h: Int) -> UIImage? { guard b > 0, h > 0, rgb.count == b * h * 3, let p = CGDataProvider(data: rgb as CFData), let c = CGImage(width: b, height: h, bitsPerComponent: 8, bitsPerPixel: 24, bytesPerRow: b * 3, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.none.rawValue), provider: p, decode: nil, shouldInterpolate: true, intent: .defaultIntent) else { return nil }; return UIImage(cgImage: c) }
    /// Menschen gehören nicht in ein Modell, das sie in jede Szene setzen kann. Gesicht oder Körper genügt.
    nonisolated static func zeigtMenschen(_ u: UIImage) async -> Bool { await Task.detached { guard let (d, b, h) = rgb(u), let c = zuBild(d, b, h)?.cgImage else { return true }; let g = VNDetectFaceRectanglesRequest(), k = VNDetectHumanRectanglesRequest(); k.upperBodyOnly = false; do { try VNImageRequestHandler(cgImage: c).perform([g, k]) } catch { return true }; return !(g.results ?? []).isEmpty || !(k.results ?? []).isEmpty }.value }
    /// Foto als Vorlage: längere Kante 512 Punkte, durch 16 teilbar
    nonisolated static func vorlagenMass(_ b: CGFloat, _ h: CGFloat) -> (Int, Int) { let f = min(1, 512 / max(b, h, 1)); return (max(64, Int(b * f) / 16 * 16), max(64, Int(h * f) / 16 * 16)) }
    nonisolated static func rgb(_ u: UIImage) -> (Data, Int, Int)? { let (b, h) = vorlagenMass(u.size.width * u.scale, u.size.height * u.scale), k = UIGraphicsImageRendererFormat(); k.scale = 1; k.opaque = true; k.preferredRange = .standard; guard let c = UIGraphicsImageRenderer(size: .init(width: b, height: h), format: k).image(actions: { _ in u.draw(in: .init(x: 0, y: 0, width: b, height: h)) }).cgImage else { return nil }
        var r = [UInt8](repeating: 0, count: b * h * 4); guard let x = CGContext(data: &r, width: b, height: h, bitsPerComponent: 8, bytesPerRow: b * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }; x.draw(c, in: .init(x: 0, y: 0, width: b, height: h)); var o = Data(capacity: b * h * 3); for i in 0 ..< b * h { o.append(r[i * 4]); o.append(r[i * 4 + 1]); o.append(r[i * 4 + 2]) }; return (o, b, h) }
    #if BILDMODELL && !targetEnvironment(simulator)
    nonisolated static func zuVorlage(_ u: UIImage) -> Vorlage? { rgb(u).map { Vorlage(rgb: $0.0, breite: $0.1, hoehe: $0.2) } }
    #endif
}
