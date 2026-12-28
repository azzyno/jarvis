import RealityKit
import SwiftUI

/// Echte Photogrammetrie von Apple: ums Auto, ein Produkt oder einen Gegenstand herumgehen, daraus entsteht ein masshaltiges 3D-Modell. Rechnet ganz auf dem iPhone, kostenlos und ohne Freigabe.
struct Erfassen: View {
    @Environment(\.dismiss) private var zu; @State private var name = ""; @State private var stand = "Leg den Gegenstand frei, damit du einmal ganz herumgehen kannst."; @State private var anteil = 0.0; @State private var rechnet = false; @State private var modell: URL?
    static var ordner: URL { URL.documentsDirectory.appending(path: "Modelle") }
    /// Schon erfasste Modelle, neueste zuerst
    static func alle() -> [URL] { ((try? FileManager.default.contentsOfDirectory(at: ordner, includingPropertiesForKeys: [.creationDateKey])) ?? []).filter { $0.pathExtension == "usdz" }.sorted { ((try? $0.resourceValues(forKeys: [.creationDateKey]).creationDate) ?? .distantPast) > ((try? $1.resourceValues(forKeys: [.creationDateKey]).creationDate) ?? .distantPast) } }
    static func dateiname(_ n: String) -> String { let s = n.filter { $0.isLetter || $0.isNumber || $0 == " " || $0 == "-" }.trimmingCharacters(in: .whitespaces).prefix(40); return s.isEmpty ? "Modell" : String(s) }
    var body: some View {
        ZStack { Color.black.ignoresSafeArea()
            #if !targetEnvironment(simulator)
            if ObjectCaptureSession.isSupported { Aufnahme(name: $name, stand: $stand, anteil: $anteil, rechnet: $rechnet, modell: $modell) } else { Hinweis("Dieses iPhone kann keine 3D-Modelle erfassen. Nötig ist ein Pro-Modell mit LiDAR.").padding(32) }
            #else
            Hinweis("3D erfassen geht nur auf dem echten iPhone.").padding(32)
            #endif
            VStack { HStack { Spacer(); Button("Schliessen") { zu() }.font(.j(16)).foregroundStyle(.white).frame(minHeight: 44) }.padding(.horizontal, 20); Spacer() } }
    }
}
#if !targetEnvironment(simulator)
private struct Aufnahme: View {
    @Binding var name: String; @Binding var stand: String; @Binding var anteil: Double; @Binding var rechnet: Bool; @Binding var modell: URL?
    @State private var sitzung = ObjectCaptureSession(); @State private var bilder = URL.temporaryDirectory.appending(path: "Erfassen-\(UUID().uuidString)"); @State private var laeuft = false
    var body: some View {
        ZStack(alignment: .bottom) {
            if rechnet || modell != nil { VStack(spacing: 18) { if let modell { Text("Fertig.").font(.j(34)); ShareLink(item: modell) { Label("3D-Modell teilen oder in AR ansehen", systemImage: "arkit") }.buttonStyle(.glassProminent).foregroundStyle(.black) } else { Text("Ich baue das Modell.").font(.j(28)); ProgressView(value: anteil).tint(.glut).frame(maxWidth: 260); Hinweis("Lass JARVIS offen. Es dauert einige Minuten.") } }.padding(32).frame(maxHeight: .infinity) } else {
                ObjectCaptureView(session: sitzung).ignoresSafeArea()
                VStack(spacing: 12) { Text(stand).font(.j(17)).multilineTextAlignment(.center); if case .ready = sitzung.state { TextField("Name, zum Beispiel Audi S3", text: $name).font(.j(19)).multilineTextAlignment(.center); Button("Beginnen") { if !sitzung.startDetecting() { stand = "Richte die Kamera auf den Gegenstand." } }.buttonStyle(.glassProminent).foregroundStyle(.black) } else if case .detecting = sitzung.state { Button("Aufnehmen") { sitzung.startCapturing(); stand = "Geh langsam einmal ganz herum." }.buttonStyle(.glassProminent).foregroundStyle(.black) } else if case .capturing = sitzung.state { HStack(spacing: 14) { if sitzung.userCompletedScanPass { Button("Noch eine Runde, höher") { sitzung.beginNewScanPass() }.buttonStyle(.glass) }; Button("Fertig") { sitzung.finish() }.buttonStyle(.glassProminent).foregroundStyle(.black).disabled(!sitzung.userCompletedScanPass) } } }.padding(20).glassEffect(.regular, in: .rect(cornerRadius: 26)).padding(20) } }
            .foregroundStyle(.white)
            .task { guard !laeuft else { return }; laeuft = true; try? FileManager.default.createDirectory(at: bilder, withIntermediateDirectories: true); var k = ObjectCaptureSession.Configuration(); k.checkpointDirectory = bilder.appending(path: "Stand"); let ziel = bilder.appending(path: "Bilder"); try? FileManager.default.createDirectory(at: ziel, withIntermediateDirectories: true); sitzung.start(imagesDirectory: ziel, configuration: k); for await s in sitzung.stateUpdates { if case .completed = s { await baue(ziel); break }; if case .failed(let e) = s { stand = "Das ging nicht: \(e.localizedDescription)"; break } } }
            .onDisappear { sitzung.cancel(); try? FileManager.default.removeItem(at: bilder) }
    }
    private func baue(_ q: URL) async { rechnet = true; do { try FileManager.default.createDirectory(at: Erfassen.ordner, withIntermediateDirectories: true); let ziel = Erfassen.ordner.appending(path: Erfassen.dateiname(name) + ".usdz"); try? FileManager.default.removeItem(at: ziel); let p = try PhotogrammetrySession(input: q); try p.process(requests: [.modelFile(url: ziel, detail: .reduced)]); for try await a in p.outputs { switch a { case .requestProgress(_, let f): anteil = f; case .requestComplete: modell = ziel; Haptik.fertig(); case .requestError(_, let e): stand = "Das Modell liess sich nicht bauen: \(e.localizedDescription)"; rechnet = false; case .processingComplete: return; default: break } } } catch { stand = "Das Modell liess sich nicht bauen: \(error.localizedDescription)"; rechnet = false } }
}
#endif
