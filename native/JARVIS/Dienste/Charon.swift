import AVFoundation
import Observation

/// Lässt nur Sprache hinaus: ein kurzer Vorlauf, damit kein Anlaut fehlt, danach etwas Ruhe, damit das Satzende erkannt wird. Stille kostet so weder Akku noch Kontingent.
struct Schleuse {
    var vor = 6, nach = 14                              // je Schritt rund 50 Millisekunden
    private(set) var offen = false
    private var ring: [Data] = [], still = 0, folge = 0, grund: Float = 0.004
    enum Tat: Equatable { case nichts, raus([Data]), ende([Data]) }
    mutating func schritt(_ pegel: Float, _ d: Data, spricht: Bool) -> Tat {
        if pegel < grund * 2 || pegel < 0.003 { grund = max(0.0008, grund * 0.95 + pegel * 0.05) }
        let laut = pegel > max(spricht ? 0.02 : 0.008, grund * (spricht ? 5 : 3)); folge = laut ? folge + 1 : 0
        if !offen { ring.append(d); if ring.count > vor { ring.removeFirst() }; guard folge >= (spricht ? 4 : 2) else { return .nichts }; offen = true; still = 0; defer { ring = [] }; return .raus(ring) }
        still = laut ? 0 : still + 1; if still > nach { offen = false; still = 0; folge = 0; return .ende([d]) }; return .raus([d])
    }
}

/// Charon in Echtzeit. Hört zu, antwortet, lässt sich unterbrechen. Fragen mit Daten und Aufträge holt er über das Werkzeug «jarvis» vom Core.
@MainActor @Observable final class Charon {
    enum Lage: Equatable { case aus, verbindet, hoert, denkt, spricht }
    private(set) var lage: Lage = .aus
    private(set) var pegel: Float = 0
    private(set) var gehoert = ""
    private(set) var gesagt = ""
    var fehler: String?
    /// Beantwortet einen Auftrag. Zurück kommt, was Charon sagen darf; nil heisst: Es war vertraulich und wurde auf dem Gerät gesprochen.
    @ObservationIgnored var werkzeug: (String) async -> String? = { _ in "Nicht verfügbar." }
    @ObservationIgnored var kontext: () -> [String: Wert] = { [:] }
    @ObservationIgnored var runde: (_ frage: String, _ antwort: String) -> Void = { _, _ in }

    private let server: Server
    private let maschine = AVAudioEngine()
    private let mund = AVAudioPlayerNode()
    private let tonAus = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 24_000, channels: 1, interleaved: false)!
    private var leitung: URLSessionWebSocketTask?
    private var lauscht: Task<Void, Never>?
    private var schleuse = Schleuse()
    private var klingt = 0
    private var nummer = 0
    private var ruhe: Task<Void, Never>?
    private var offeneTaten: [String: Task<Void, Never>] = [:]
    init(server: Server) { self.server = server }
    var an: Bool { lage != .aus }

    func start() async {
        guard lage == .aus else { return }; fehler = nil; lage = .verbindet; nummer += 1; let n = nummer
        guard await AVAudioApplication.requestRecordPermission() else { lage = .aus; fehler = "Das Mikrofon ist nicht erlaubt. Ändern kannst du das in den iPhone-Einstellungen."; return }
        do {
            async let a = server.ausweis("gespraech", kontext()); try tonAn(); let w = try await a
            guard n == nummer, let u = URL(string: w.url.s), u.host() == "generativelanguage.googleapis.com", w.ausweis.da else { throw Fehler.server("Charon ist gerade nicht verfügbar.") }
            var c = URLComponents(url: u, resolvingAgainstBaseURL: false)!; c.queryItems = [.init(name: "access_token", value: w.ausweis.s)]
            let l = server.netz.webSocketTask(with: c.url!); l.maximumMessageSize = 8 << 20; leitung = l; l.resume(); try await sende(["setup": w.setup]); lauscht = Task { [weak self] in await self?.empfange(l, n) }
        } catch { guard n == nummer else { return }; stopp(); fehler = error.localizedDescription }
    }
    func stopp() {
        nummer += 1; lauscht?.cancel(); lauscht = nil; ruhe?.cancel(); offeneTaten.values.forEach { $0.cancel() }; offeneTaten = [:]; leitung?.cancel(with: .normalClosure, reason: nil); leitung = nil
        maschine.inputNode.removeTap(onBus: 0); mund.stop(); maschine.stop(); klingt = 0; pegel = 0; lage = .aus; gehoert = ""; gesagt = ""
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // MARK: Ton
    private func tonAn() throws {
        let s = AVAudioSession.sharedInstance(); try s.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP, .allowBluetoothA2DP]); try s.setPreferredIOBufferDuration(0.02); try s.setActive(true)
        let ein = maschine.inputNode; try? ein.setVoiceProcessingEnabled(true)      // Echo unterdrückt das iPhone selbst, in Hardware
        if !maschine.attachedNodes.contains(mund) { maschine.attach(mund); maschine.connect(mund, to: maschine.mainMixerNode, format: tonAus) }
        let f = ein.outputFormat(forBus: 0); guard f.sampleRate > 0, let ziel = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true), let mono = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: f.sampleRate, channels: 1, interleaved: false), let um = AVAudioConverter(from: mono, to: ziel) else { throw Fehler.server("Das Mikrofon antwortet nicht.") }
        ein.removeTap(onBus: 0)
        ein.installTap(onBus: 0, bufferSize: AVAudioFrameCount(f.sampleRate / 20), format: f) { [weak self] b, _ in
            guard let q = b.floatChannelData, b.frameLength > 0, let m = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: b.frameLength) else { return }
            m.frameLength = b.frameLength; memcpy(m.floatChannelData![0], q[0], Int(b.frameLength) * 4); var e: Float = 0; for i in 0..<Int(b.frameLength) { e += q[0][i] * q[0][i] }; let p = (e / Float(b.frameLength)).squareRoot()
            guard let z = AVAudioPCMBuffer(pcmFormat: ziel, frameCapacity: AVAudioFrameCount(Double(b.frameLength) * 16_000 / f.sampleRate) + 32) else { return }
            var gegeben = false; um.convert(to: z, error: nil) { _, st in if gegeben { st.pointee = .noDataNow; return nil }; gegeben = true; st.pointee = .haveData; return m }
            guard z.frameLength > 0, let i = z.int16ChannelData else { return }; let d = Data(bytes: i[0], count: Int(z.frameLength) * 2)
            Task { @MainActor [weak self] in self?.mikrofon(p, d) }
        }
        maschine.prepare(); try maschine.start(); mund.play()
    }
    private func mikrofon(_ p: Float, _ d: Data) {
        guard lage != .aus else { return }; if lage != .spricht { pegel = pegel * 0.6 + min(1, p * 9) * 0.4 }; guard leitung != nil, lage != .verbindet else { return }
        func hinaus(_ L: [Data]) { let d = L.reduce(Data(), +); Task { try? await sende(["realtimeInput": .objekt(["audio": .objekt(["data": .text(d.base64EncodedString()), "mimeType": .text("audio/pcm;rate=16000")])])]) } }
        switch schleuse.schritt(p, d, spricht: lage == .spricht) { case .nichts: break; case .raus(let L): ruhe?.cancel(); hinaus(L); case .ende(let L): hinaus(L); Task { try? await sende(["realtimeInput": .objekt(["audioStreamEnd": .wahr(true)])]) }; warteRuhe() }
    }
    /// Nach zehn Minuten ohne ein Wort schliesst er die Leitung von selbst
    private func warteRuhe() { ruhe?.cancel(); ruhe = Task { [weak self] in try? await Task.sleep(for: .seconds(600)); if !Task.isCancelled { self?.stopp() } } }
    private func spiele(_ d: Data) {
        let n = d.count / 2; guard n > 0, let b = AVAudioPCMBuffer(pcmFormat: tonAus, frameCapacity: AVAudioFrameCount(n)), let z = b.floatChannelData else { return }; b.frameLength = AVAudioFrameCount(n); var e: Float = 0
        d.withUnsafeBytes { r in let i = r.bindMemory(to: Int16.self); for k in 0..<n { let v = Float(Int16(littleEndian: i[k])) / 32768; z[0][k] = v; e += v * v } }
        klingt += 1; lage = .spricht; pegel = min(1, (e / Float(n)).squareRoot() * 5); let m = nummer
        mund.scheduleBuffer(b, completionCallbackType: .dataPlayedBack) { [weak self] _ in Task { @MainActor [weak self] in guard let self, m == self.nummer else { return }; self.klingt = max(0, self.klingt - 1); if self.klingt == 0, self.lage == .spricht { self.lage = self.offeneTaten.isEmpty ? .hoert : .denkt; self.pegel = 0 } } }
        if !mund.isPlaying { mund.play() }
    }

    // MARK: Leitung
    private func sende(_ o: [String: Wert]) async throws { guard let leitung else { return }; try await leitung.send(.string(String(decoding: try JSONEncoder().encode(Wert.objekt(o)), as: UTF8.self))) }
    private func empfange(_ l: URLSessionWebSocketTask, _ n: Int) async {
        do { while !Task.isCancelled { let m = try await l.receive(); guard n == nummer else { return }; let d: Data = switch m { case .string(let s): Data(s.utf8); case .data(let d): d; @unknown default: Data() }; if let w = Wert.lies(d) { nimm(w) } } }
        catch { guard n == nummer, lage != .aus else { return }; let grund = String(decoding: l.closeReason ?? Data(), as: UTF8.self); let voll = grund.range(of: "quota|exhaust|limit", options: [.regularExpression, .caseInsensitive]) != nil; stopp(); fehler = voll ? "Das Gratis-Kontingent für Echtzeitgespräche ist gerade erschöpft. Schreiben geht weiter." : nil; if !voll { await start() } }
    }
    private func nimm(_ w: Wert) {
        if w.setupComplete != .nichts { lage = .hoert; warteRuhe(); return }
        for f in w.toolCall.functionCalls.l { let id = f.id.s, name = f.name.s, auf = f.args.auftrag.s; if lage != .spricht { lage = .denkt }
            offeneTaten[id] = Task { [weak self] in guard let self else { return }; let r = await self.werkzeug(auf); guard !Task.isCancelled else { return }; self.offeneTaten[id] = nil
                try? await self.sende(["toolResponse": .objekt(["functionResponses": .liste([.objekt(["id": .text(id), "name": .text(name), "response": .objekt(["ergebnis": .text(r ?? "Die Antwort ist vertraulich. Er hat sie auf dem iPhone gesehen und gehört. Sag dazu nichts, warte auf ihn.")])])])])]); if self.lage == .denkt { self.lage = .hoert } } }
        for i in w.toolCallCancellation.ids.l { offeneTaten[i.s]?.cancel(); offeneTaten[i.s] = nil }
        let c = w.serverContent; guard c != .nichts else { return }
        if c.interrupted.b { mund.stop(); klingt = 0; mund.play(); lage = .hoert; gesagt = "" }
        if c.inputTranscription.text.da { if !gesagt.isEmpty { gesagt = ""; gehoert = "" }; gehoert += c.inputTranscription.text.s }
        for t in c.modelTurn.parts.l { if t.inlineData.data.da, let d = Data(base64Encoded: t.inlineData.data.s) { spiele(d) } }
        if c.outputTranscription.text.da { gesagt += c.outputTranscription.text.s }
        if c.turnComplete.b { let f = gehoert.trimmingCharacters(in: .whitespacesAndNewlines), a = gesagt.trimmingCharacters(in: .whitespacesAndNewlines); if !f.isEmpty || !a.isEmpty { runde(f, a) }; gehoert = "" }
    }
}

/// Spricht auf dem Gerät, ohne Netz. Für Vertrauliches und für den Fall, dass Charon nicht erreichbar ist.
@MainActor final class Geraetestimme: NSObject, AVSpeechSynthesizerDelegate {
    private let s = AVSpeechSynthesizer(); private var fertig: CheckedContinuation<Void, Never>?
    override init() { super.init(); s.delegate = self }
    static func stimme() -> AVSpeechSynthesisVoice? { let V = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("de") && $0.gender == .male }; return V.max { $0.quality.rawValue < $1.quality.rawValue } ?? AVSpeechSynthesisVoice(language: "de-DE") }
    func sprich(_ t: String) async { stopp(); let u = AVSpeechUtterance(string: t); u.voice = Self.stimme(); u.rate = 0.49; await withCheckedContinuation { c in fertig = c; s.speak(u) } }
    func stopp() { if s.isSpeaking { s.stopSpeaking(at: .immediate) }; fertig?.resume(); fertig = nil }
    private func ende() { fertig?.resume(); fertig = nil }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { Task { @MainActor in self.ende() } }
}
