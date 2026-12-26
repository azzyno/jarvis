import AVFoundation
import CarPlay
import Speech

/// JARVIS im Auto, vorbereitet für die Kategorie «voice-based conversation» (ab iOS 26.4): hört sofort zu, antwortet gesprochen, zeigt keine Texte und keine Bilder.
/// Erscheint erst im Auto, wenn Apple die Berechtigung com.apple.developer.carplay-voice-based-conversation erteilt. Sie steht darum nicht in den Berechtigungen dieser App.
final class AutoSzene: UIResponder, CPTemplateApplicationSceneDelegate {
    private var verbindung: CPInterfaceController?, stimme: CPVoiceControlTemplate?, lauf: Task<Void, Never>?
    private let ohr = AutoOhr()
    func templateApplicationScene(_ s: CPTemplateApplicationScene, didConnect c: CPInterfaceController) {
        verbindung = c; func stand(_ id: String, _ t: String, _ b: String) -> CPVoiceControlState { CPVoiceControlState(identifier: id, titleVariants: [t], image: UIImage(systemName: b), repeats: true) }
        let v = CPVoiceControlTemplate(voiceControlStates: [stand("hoert", "Ich höre", "waveform"), stand("denkt", "Einen Moment", "ellipsis"), stand("spricht", "JARVIS", "speaker.wave.2"), stand("fehler", "Bitte nochmals", "exclamationmark.circle")]); stimme = v; c.setRootTemplate(v, animated: false, completion: nil); lauf = Task { await gespraech() }
    }
    func templateApplicationScene(_ s: CPTemplateApplicationScene, didDisconnectInterfaceController c: CPInterfaceController) { lauf?.cancel(); lauf = nil; ohr.stopp(); Kern.eins.geraet.stopp(); verbindung = nil; stimme = nil }
    private func zeig(_ id: String) { stimme?.activateVoiceControlState(withIdentifier: id) }
    @MainActor private func gespraech() async {
        let k = Kern.eins; if k.angemeldet { zeig("denkt"); if let r = try? await k.denke("Ich fahre los", still: true) { zeig("spricht"); await k.sprich(r.text, privat: true) } }
        var still = 0; while !Task.isCancelled && still < 3 { zeig("hoert"); do { guard let t = try await ohr.satz(), !t.isEmpty else { still += 1; continue }; still = 0; zeig("denkt"); let r = try await k.denke(t); zeig("spricht"); await k.sprich(r.text, privat: r.privat) } catch is CancellationError { return } catch { zeig("fehler"); await k.geraet.sprich(error.localizedDescription); still += 1 } }
    }
}
/// Ein Satz vom Automikrofon, erkannt auf dem Gerät, wenn das iPhone es anbietet
@MainActor final class AutoOhr {
    private let maschine = AVAudioEngine(); private var aufgabe: SFSpeechRecognitionTask?
    func stopp() { aufgabe?.cancel(); aufgabe = nil; if maschine.isRunning { maschine.stop(); maschine.inputNode.removeTap(onBus: 0) } }
    func satz() async throws -> String? {
        stopp(); let darf = await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0 == .authorized) } }
        guard darf, let e = SFSpeechRecognizer(locale: Locale(identifier: "de-CH")) ?? SFSpeechRecognizer(locale: Locale(identifier: "de-DE")), e.isAvailable else { throw Fehler.server("Die Spracherkennung ist nicht erlaubt.") }
        let s = AVAudioSession.sharedInstance(); try s.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetoothHFP, .duckOthers]); try s.setActive(true); let r = SFSpeechAudioBufferRecognitionRequest(); r.shouldReportPartialResults = true; r.requiresOnDeviceRecognition = e.supportsOnDeviceRecognition
        let n = maschine.inputNode; n.installTap(onBus: 0, bufferSize: 1024, format: n.outputFormat(forBus: 0)) { b, _ in r.append(b) }; maschine.prepare(); try maschine.start(); defer { stopp() }
        let H = Halter(); let beginn = Date(); aufgabe = e.recognitionTask(with: r) { x, _ in if let t = x?.bestTranscription.formattedString { H.setze(t) } }
        while true { try await Task.sleep(for: .milliseconds(100)); let (t, z) = H.lies(); if !t.isEmpty && Date().timeIntervalSince(z) > 1.1 { return t }; if t.isEmpty && Date().timeIntervalSince(beginn) > 12 { return nil } }
    }
    private final class Halter: @unchecked Sendable { private var t = "", z = Date(); private let s = NSLock(); func setze(_ x: String) { s.withLock { if x != t { t = x; z = Date() } } }; func lies() -> (String, Date) { s.withLock { (t, z) } } }
}
