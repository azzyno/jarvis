import PDFKit
import UIKit
import Vision
import VisionKit
import SwiftUI

/// Papier lesen, ganz auf dem iPhone: Apples Texterkennung und QR-Codes. Es geht nur der Text an den eigenen Server, nie ein Bild an einen fremden Dienst.
enum Papier {
    struct Blatt: Sendable { var name: String; var text: String; var qr: String; var daten: Data; var typ: String; var seiten: Int }
    struct Stueck: Sendable { let text: String; let x, y, hoehe: Double }
    /// Textstücke zu Zeilen: gleiche Höhe gehört zusammen, links vor rechts. y zählt von unten. Rein, unit-getestet.
    static func zeilen(_ S: [Stueck]) -> String {
        var L: [(y: Double, h: Double, T: [Stueck])] = []
        for s in S.sorted(by: { $0.y > $1.y }) { if let i = L.firstIndex(where: { abs($0.y - s.y) < max($0.h, s.hoehe) * 0.55 }) { L[i].T.append(s) } else { L.append((s.y, s.hoehe, [s])) } }
        return L.map { $0.T.sorted { $0.x < $1.x }.map(\.text).joined(separator: " ") }.joined(separator: "\n")
    }
    private static func erkenne(_ c: CGImage) throws -> (String, String) {
        let t = VNRecognizeTextRequest(); t.recognitionLevel = .accurate; t.recognitionLanguages = ["de-DE", "fr-FR", "en-US"]; t.usesLanguageCorrection = true; let q = VNDetectBarcodesRequest(); q.symbologies = [.qr]
        try VNImageRequestHandler(cgImage: c).perform([t, q])
        let S = (t.results ?? []).compactMap { r in r.topCandidates(1).first.map { Stueck(text: $0.string, x: r.boundingBox.minX, y: r.boundingBox.midY, hoehe: r.boundingBox.height) } }
        return (zeilen(S), (q.results ?? []).compactMap(\.payloadStringValue).first { $0.hasPrefix("SPC") } ?? "")
    }
    private static func gerade(_ u: UIImage, breit: CGFloat = 2200) -> UIImage { let f = min(1, breit / max(u.size.width * u.scale, 1)), g = CGSize(width: u.size.width * u.scale * f, height: u.size.height * u.scale * f), k = UIGraphicsImageRendererFormat(); k.scale = 1; k.opaque = true; return UIGraphicsImageRenderer(size: g, format: k).image { _ in u.draw(in: CGRect(origin: .zero, size: g)) } }
    /// Mehrere Bilder sind die Seiten eines Schriftstücks. Das Original wird als PDF abgelegt.
    static func aus(_ bilder: [UIImage], name: String) async throws -> Blatt { try await Task.detached(priority: .userInitiated) {
        var text = "", qr = ""; let pdf = PDFDocument(), viele = bilder.count > 6
        for b in bilder.prefix(12) { let g = gerade(b); guard let c = g.cgImage else { continue }; let (t, q) = try erkenne(c); text += t + "\n"; if qr.isEmpty { qr = q }; if let s = PDFPage(image: gerade(b, breit: viele ? 1000 : 1300), options: [.compressionQuality: viele ? 0.4 : 0.6]) { pdf.insert(s, at: pdf.pageCount) } }
        guard pdf.pageCount > 0, let d = pdf.dataRepresentation() else { throw Fehler.server("Dieses Bild kann ich nicht lesen.") }; return Blatt(name: name, text: text, qr: qr, daten: d, typ: "application/pdf", seiten: pdf.pageCount) }.value }
    static func aus(pdf d: Data, name: String) async throws -> Blatt { try await Task.detached(priority: .userInitiated) {
        guard let p = PDFDocument(data: d), !p.isLocked else { throw Fehler.server("Diese PDF-Datei ist geschützt oder beschädigt.") }; var text = "", qr = ""
        for i in 0 ..< min(p.pageCount, 20) { guard let s = p.page(at: i) else { continue }; let t = s.string ?? "", leer = t.filter { !$0.isWhitespace }.count < 40; if leer || qr.isEmpty && (i == 0 || i == p.pageCount - 1) { let r = s.bounds(for: .mediaBox), f = 2000 / max(r.width, 1); if let c = s.thumbnail(of: CGSize(width: r.width * f, height: r.height * f), for: .mediaBox).cgImage { let (e, q) = try erkenne(c); if qr.isEmpty { qr = q }; if !t.isEmpty || !e.isEmpty { text += e + "\n" }; continue } }; text += t + "\n" }
        return Blatt(name: name, text: text, qr: qr, daten: d, typ: "application/pdf", seiten: p.pageCount) }.value }
}
/// Apples Dokumentenscanner: findet die Ränder und entzerrt selbst
struct Scanner: UIViewControllerRepresentable { let fertig: ([UIImage]) -> Void
    static var geht: Bool { VNDocumentCameraViewController.isSupported }
    func makeUIViewController(context: Context) -> VNDocumentCameraViewController { let c = VNDocumentCameraViewController(); c.delegate = context.coordinator; return c }
    func updateUIViewController(_ c: VNDocumentCameraViewController, context: Context) {}
    func makeCoordinator() -> Bote { Bote(fertig: fertig) }
    final class Bote: NSObject, VNDocumentCameraViewControllerDelegate { let fertig: ([UIImage]) -> Void; init(fertig: @escaping ([UIImage]) -> Void) { self.fertig = fertig }
        func documentCameraViewController(_ c: VNDocumentCameraViewController, didFinishWith s: VNDocumentCameraScan) { let L = (0 ..< s.pageCount).map { s.imageOfPage(at: $0) }; c.dismiss(animated: true); fertig(L) }
        func documentCameraViewControllerDidCancel(_ c: VNDocumentCameraViewController) { c.dismiss(animated: true) }
        func documentCameraViewController(_ c: VNDocumentCameraViewController, didFailWithError e: Error) { c.dismiss(animated: true) } }
}
