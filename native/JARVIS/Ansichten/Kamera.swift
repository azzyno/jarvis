import AVFoundation
import PhotosUI
import SwiftUI

/// Zeig ihm etwas: Kamera auf, Frage dazu, Antwort. Das Bild geht nur für diese eine Frage hinaus und wird nicht gespeichert.
@MainActor @Observable final class Auge: NSObject, AVCapturePhotoCaptureDelegate {
    @ObservationIgnored let sitzung = AVCaptureSession()
    @ObservationIgnored private let foto = AVCapturePhotoOutput()
    @ObservationIgnored private var warte: CheckedContinuation<UIImage?, Never>?
    private(set) var bereit = false
    private(set) var hinweis = ""
    func start() async { guard !bereit else { return }; guard await AVCaptureDevice.requestAccess(for: .video) else { hinweis = "Die Kamera ist nicht erlaubt."; return }; guard let k = AVCaptureDevice.default(.builtInTripleCamera, for: .video, position: .back) ?? AVCaptureDevice.default(for: .video), let e = try? AVCaptureDeviceInput(device: k), sitzung.canAddInput(e), sitzung.canAddOutput(foto) else { hinweis = "Hier gibt es keine Kamera. Wähl ein Foto."; return }; sitzung.beginConfiguration(); sitzung.sessionPreset = .photo; sitzung.addInput(e); sitzung.addOutput(foto); sitzung.commitConfiguration(); let s = sitzung; await Task.detached { s.startRunning() }.value; bereit = true }
    func stopp() { let s = sitzung; Task.detached { s.stopRunning() } }
    func nimm() async -> UIImage? { guard bereit else { return nil }; return await withCheckedContinuation { c in warte = c; foto.capturePhoto(with: AVCapturePhotoSettings(), delegate: self) } }
    nonisolated func photoOutput(_ o: AVCapturePhotoOutput, didFinishProcessingPhoto p: AVCapturePhoto, error: Error?) { let d = p.fileDataRepresentation(); Task { @MainActor in self.warte?.resume(returning: d.flatMap(UIImage.init(data:))); self.warte = nil } }
    /// Klein genug für die Leitung, ohne Ort und Aufnahmedaten
    nonisolated static func verpacke(_ b: UIImage) -> String? { let k = min(1, 1280 / max(b.size.width, b.size.height)), g = CGSize(width: (b.size.width * k).rounded(), height: (b.size.height * k).rounded()), f = UIGraphicsImageRendererFormat(); f.scale = 1; let i = UIGraphicsImageRenderer(size: g, format: f).image { _ in b.draw(in: .init(origin: .zero, size: g)) }; for q in [0.78, 0.6, 0.42] { if let d = i.jpegData(compressionQuality: q), d.count < 1_350_000 { return "data:image/jpeg;base64," + d.base64EncodedString() } }; return nil }
}
struct Sucher: UIViewRepresentable { let s: AVCaptureSession; final class V: UIView { override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self } }
    func makeUIView(context: Context) -> V { let v = V(); let l = v.layer as! AVCaptureVideoPreviewLayer; l.session = s; l.videoGravity = .resizeAspectFill; return v }; func updateUIView(_ v: V, context: Context) {} }
struct KameraAnsicht: View {
    @Environment(Kern.self) private var kern; @Environment(\.dismiss) private var zu; @State private var auge = Auge(); @State private var bild: UIImage?; @State private var frage = ""; @State private var wahl: PhotosPickerItem?
    var body: some View { ZStack { Color.black.ignoresSafeArea(); if let bild { Image(uiImage: bild).resizable().scaledToFill().ignoresSafeArea() } else if auge.bereit { Sucher(s: auge.sitzung).ignoresSafeArea() }; LinearGradient(colors: [.clear, .black.opacity(0.85)], startPoint: .center, endPoint: .bottom).ignoresSafeArea().allowsHitTesting(false)
        VStack(alignment: .leading, spacing: 18) { HStack { Spacer(); Button { zu() } label: { Image(systemName: "xmark").frame(width: 44, height: 44) }.glassEffect(.regular.interactive(), in: .circle).accessibilityLabel("Schliessen").accessibilityIdentifier("schliessen") }; Spacer(); Text(kern.denkt ? "Ich schaue es mir an." : !kern.antwort.isEmpty && bild != nil ? kern.antwort : auge.hinweis).font(.j(22)).lineSpacing(4); HStack(spacing: 14) { TextField("Was willst du wissen?", text: $frage).font(.j(18)).padding(.horizontal, 20).frame(height: 54).glassEffect(.regular, in: .capsule).submitLabel(.send).onSubmit(los); PhotosPicker(selection: $wahl, matching: .images) { Image(systemName: "photo").frame(width: 54, height: 54) }.glassEffect(.regular.interactive(), in: .circle).accessibilityLabel("Foto wählen"); Button(action: los) { Image(systemName: bild == nil ? "camera" : "arrow.clockwise").frame(width: 54, height: 54) }.glassEffect(.regular.tint(.glut.opacity(0.4)).interactive(), in: .circle).accessibilityLabel(bild == nil ? "Aufnehmen und fragen" : "Neues Bild") } }.padding(20).foregroundStyle(.white) }
        .task { kern.leere(); await auge.start() }.onDisappear { auge.stopp() }.onChange(of: wahl) { _, w in Task { if let d = try? await w?.loadTransferable(type: Data.self), let i = UIImage(data: d) { bild = i; await schau(i) } } } }
    private func los() { if bild != nil, frage.isEmpty { bild = nil; kern.leere(); return }; Task { if let b = bild { await schau(b) } else if let b = await auge.nimm() { Haptik.beginn(); bild = b; await schau(b) } } }
    private func schau(_ b: UIImage) async { guard let d = await Task.detached(operation: { Auge.verpacke(b) }).value else { return }; let f = frage.isEmpty ? "Was siehst du? Sag mir das Wichtigste." : frage; frage = ""; await kern.frage(f, bild: d) }
}
