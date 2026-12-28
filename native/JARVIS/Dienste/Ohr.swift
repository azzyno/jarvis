import Contacts
import AVFoundation
import Observation
import SwiftUI
#if canImport(BonsaiEngine) && !targetEnvironment(simulator)
import BonsaiEngine
#endif

/// Kurmancî verstehen ohne Netz. Das Modell kommt einmal übers WLAN, danach verlässt keine Aufnahme das iPhone.
@MainActor @Observable final class Ohr {
    enum Stand: Equatable { case fehlt, laedt(Double), bereit, fehler(String) }
    static let eins = Ohr()
    /// Fester, geprüfter Stand. Quelle: Meta omniASR-LLM-1B-v2, Apache 2.0, für Apple-Chips verkleinert.
    nonisolated static let teile: [BildLager.Datei] = [("worte.json", (106_714, "4681ef7ca75d92b9bc1dc4ecfb0ebae5ca260cd4c6e27a159c68479b0b15b6d6")), ("folge-ku.bin", (35_949_585, "7d7faac2eee336e19b841445fc2309e572f2de00f1d8d7adbf299f9ded768072")), ("gewichte.safetensors", (1_383_145_408, "5201e0da6ab950e725684687ae816c0537fa01647f6f3c20962fae036eba4043"))].map { .init(pfad: $0.0, groesse: $0.1.0, sha: $0.1.1, quelle: URL(string: "https://github.com/azzyno/jarvis/releases/download/kurmanci-ohr-1/\($0.0)")!) }
    nonisolated static var ordner: URL { URL.applicationSupportDirectory.appending(path: "Kurmanciohr") }
    private(set) var stand: Stand; private(set) var hoert = false; private(set) var versteht = false; private(set) var pegel: Float = 0; var fehler: String?
    @ObservationIgnored private var lauf: Task<Void, Never>?; @ObservationIgnored private let maschine = AVAudioEngine(); @ObservationIgnored private var fertig: CheckedContinuation<[Float], Never>?
    #if canImport(BonsaiEngine) && !targetEnvironment(simulator)
    /// Namen aus den Kontakten, nur wenn er sie schon freigegeben hat. Sie bleiben auf dem iPhone und helfen dem Gehör bei Eigennamen.
    nonisolated static func adressbuch() -> [String] { guard CNContactStore.authorizationStatus(for: .contacts) == .authorized else { return [] }; var L: [String] = []; let f = CNContactFetchRequest(keysToFetch: [CNContactGivenNameKey as CNKeyDescriptor, CNContactFamilyNameKey as CNKeyDescriptor]); try? CNContactStore().enumerateContacts(with: f) { k, halt in L += [k.givenName, k.familyName]; if L.count > 3000 { halt.pointee = true } }; return L }
    @ObservationIgnored private var kern: Kurdischohr?; @ObservationIgnored private var folge: Wortfolge?
    #endif
    init() { stand = FileManager.default.fileExists(atPath: Self.ordner.appending(path: "fertig").path) ? .bereit : .fehlt }
    static var geraet: String? {
        #if targetEnvironment(simulator)
        return "Das geht nur auf dem echten iPhone."
        #elseif !BILDMODELL
        return "Diese Fassung wurde ohne eigenes Gehör gebaut."
        #else
        return ProcessInfo.processInfo.physicalMemory > 7_500_000_000 ? nil : "Dieses iPhone hat dafür zu wenig Speicher."
        #endif
    }
    func lade() {
        guard lauf == nil, stand != .bereit else { return }; stand = .laedt(0)
        lauf = Task { do { let k = URLSessionConfiguration.default; k.allowsExpensiveNetworkAccess = false; k.allowsConstrainedNetworkAccess = false; k.waitsForConnectivity = true; k.timeoutIntervalForResource = 3 * 3600; let netz = URLSession(configuration: k), fm = FileManager.default; try fm.createDirectory(at: Self.ordner, withIntermediateDirectories: true); var o = Self.ordner, r = URLResourceValues(); r.isExcludedFromBackup = true; try? o.setResourceValues(r)
                let ganz = Self.teile.reduce(0) { $0 + $1.groesse }; var da = 0
                for f in Self.teile { let ziel = Self.ordner.appending(path: f.pfad); if ((try? fm.attributesOfItem(atPath: ziel.path))?[.size] as? NSNumber)?.intValue == f.groesse { da += f.groesse; continue }; let z = Zaehler(), vor = da; let uhr = Task { while !Task.isCancelled { try? await Task.sleep(for: .milliseconds(400)); if let n = z.geladen { stand = .laedt(Double(vor + Int(n)) / Double(ganz)) } } }; defer { uhr.cancel() }
                    let (tmp, a) = try await netz.download(from: f.quelle, delegate: z); guard (a as? HTTPURLResponse)?.statusCode == 200 else { throw Fehler.server("Das Sprachmodell ist gerade nicht erreichbar.") }; if let s = f.sha { guard try await BildLager.pruefsumme(tmp) == s else { throw Fehler.server("Ein Teil kam beschädigt an. Versuch es nochmals.") } }; try? fm.removeItem(at: ziel); try fm.moveItem(at: tmp, to: ziel); da += f.groesse }
                try Data().write(to: Self.ordner.appending(path: "fertig")); stand = .bereit; Haptik.fertig() } catch is CancellationError { stand = .fehlt } catch { stand = .fehler((error as? Fehler)?.errorDescription ?? "Das Laden brach ab.") }; lauf = nil }
    }
    func loesche() { lauf?.cancel(); vergiss(); try? FileManager.default.removeItem(at: Self.ordner); stand = .fehlt }
    /// Gibt den Speicher wieder frei, zum Beispiel bevor gemalt wird
    func vergiss() {
        #if canImport(BonsaiEngine) && !targetEnvironment(simulator)
        kern?.frei(); kern = nil; folge = nil
        #endif
    }


    /// Hört einen Satz, bis er kurz schweigt. Danach Lesarten, die beste zuerst.
    func satz(sprache: String = "ku") async throws -> [String] {
        guard stand == .bereit, !hoert, !versteht else { return [] }; fehler = nil; guard await AVAudioApplication.requestRecordPermission() else { throw Fehler.server("Das Mikrofon ist nicht erlaubt.") }
        let ton = try await nimmAuf(); guard ton.count > 6000 else { return [] }; versteht = true; defer { versteht = false }
        #if canImport(BonsaiEngine) && !targetEnvironment(simulator)
        if kern == nil { let o = Self.ordner; (kern, folge) = try await Task.detached { (try Kurdischohr(ordner: o), (try? Data(contentsOf: o.appending(path: "folge-ku.bin"))).flatMap { Wortfolge($0, namen: Self.adressbuch()) }) }.value }; let k = kern!, f = folge, strahl = Strahlen.zahl(sekunden: Double(ton.count) / 16000, sparen: ProcessInfo.processInfo.isLowPowerModeEnabled, heiss: ProcessInfo.processInfo.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue); return try await Task.detached(priority: .userInitiated) { var L: [String] = []; let R = try k.hoere(ton, sprache: sprache, strahl: strahl); for x in sprache == "ku" ? f?.ordne(R) ?? R : R where !x.text.isEmpty && !L.contains(x.text) { L.append(x.text) }; return L }.value
        #else
        return []
        #endif
    }
    func stopp() { guard hoert else { return }; hoert = false; maschine.inputNode.removeTap(onBus: 0); maschine.stop(); pegel = 0; fertig?.resume(returning: gesammelt.nimm()); fertig = nil; try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    @ObservationIgnored private let gesammelt = Sammler()
    private func nimmAuf() async throws -> [Float] {
        let s = AVAudioSession.sharedInstance(); try s.setCategory(.playAndRecord, mode: .measurement, options: [.allowBluetoothHFP, .duckOthers]); try s.setActive(true); let e = maschine.inputNode, ein = e.outputFormat(forBus: 0), aus = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)!; guard ein.sampleRate > 0, let w = AVAudioConverter(from: ein, to: aus) else { throw Fehler.server("Das Mikrofon antwortet nicht.") }
        _ = gesammelt.nimm(); let sammel = gesammelt; hoert = true; Haptik.beginn()
        e.installTap(onBus: 0, bufferSize: 2048, format: ein) { [weak self] b, _ in guard let p = AVAudioPCMBuffer(pcmFormat: aus, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * 16_000 / ein.sampleRate) + 32) else { return }; var gab = false; w.convert(to: p, error: nil) { _, z in if gab { z.pointee = .noDataNow; return nil }; gab = true; z.pointee = .haveData; return b }; guard let c = p.floatChannelData, p.frameLength > 0 else { return }; let x = Array(UnsafeBufferPointer(start: c[0], count: Int(p.frameLength))), (l, ende) = sammel.gib(x); Task { @MainActor [weak self] in self?.pegel = l; if ende { self?.stopp() } } }
        maschine.prepare(); do { try maschine.start() } catch { hoert = false; e.removeTap(onBus: 0); throw error }; return await withCheckedContinuation { fertig = $0 }
    }
    private final class Zaehler: NSObject, URLSessionTaskDelegate, @unchecked Sendable { private var t: URLSessionTask?; var geladen: Int64? { t?.countOfBytesReceived }; func urlSession(_ session: URLSession, didCreateTask task: URLSessionTask) { t = task } }
}

/// Aufwand des Kurmancî-Gehörs
enum Strahlen {
    /// Wie viele Sätze er zugleich verfolgt. An 120 Aufnahmen: 8 Strahlen 12,1 % falsche Wörter, 4 in 72 % der Zeit 12,5 %, 2 in 70 % der Zeit 13,3 %. Rein, unit-getestet.
    static func zahl(sekunden: Double, sparen: Bool, heiss: Bool) -> Int { sparen || heiss ? 2 : sekunden > 8 ? 4 : 8 }
}

/// Sammelt den Ton und merkt, wann der Satz zu Ende ist: nach gesprochenem Anfang 1,1 Sekunden Ruhe, spätestens nach 28 Sekunden. Rein bis auf die Sperre, unit-getestet.
final class Sammler: @unchecked Sendable {
    private let sperre = NSLock(); private var ton: [Float] = [], grund: Float = 0.004, sprach = 0, ruhe = 0
    func gib(_ x: [Float]) -> (Float, Bool) { sperre.lock(); defer { sperre.unlock() }; let l = (x.reduce(0) { $0 + $1 * $1 } / Float(max(1, x.count))).squareRoot(); ton += x; if l < max(0.008, grund * 3) { grund = max(0.0008, grund * 0.95 + l * 0.05); ruhe += x.count } else { sprach += x.count; ruhe = 0 }; if sprach < 1600, ton.count > 16_000 { ton.removeFirst(ton.count - 16_000) }; return (l, sprach > 4000 && ruhe > 17_600 || ton.count > 448_000 || sprach == 0 && ruhe > 128_000) }
    func nimm() -> [Float] { sperre.lock(); defer { sperre.unlock() }; let t = sprach > 1600 ? ton : []; ton = []; grund = 0.004; sprach = 0; ruhe = 0; return t }
}
struct OhrTeil: View { @State private var ohr = Ohr.eins
    var body: some View { VStack(alignment: .leading, spacing: 8) { Text("Kurmancî verstehen").font(.j(21)); if let g = Ohr.geraet { Hinweis(g) } else { switch ohr.stand {
        case .bereit: Hinweis("Bereit. Halte im Zuhause die Sprechtaste gedrückt und sprich Kurmancî. Deine Stimme bleibt auf dem iPhone, an JARVIS geht nur der erkannte Satz."); Button("Sprachmodell löschen") { ohr.loesche() }.font(.j(15)).foregroundStyle(Color.leise).frame(minHeight: 44)
        case .laedt(let p): ProgressView(value: p).tint(.glut); Text("Lade, \(Int(p * 100)) Prozent.").font(.j(15)).foregroundStyle(Color.leise)
        case .fehlt, .fehler: if case .fehler(let t) = ohr.stand { Hinweis(t) }; Hinweis("Ein eigenes Sprachmodell für Kurmancî, \((Double(Ohr.teile.reduce(0) { $0 + $1.groesse }) / 1e9).formatted(.number.precision(.fractionLength(1)))) Gigabyte, einmal im WLAN. In der Messung an 250 fremden Aufnahmen rund 13 von 100 falsche Wörter statt 20 mit dem bisherigen."); Button("Laden") { ohr.lade() }.buttonStyle(.glass).font(.j(16, .medium)) } } }.padding(.vertical, 14) }
}
