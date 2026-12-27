import CoreGraphics
import Foundation
import ImageIO
import MLX
import UniformTypeIdentifiers

// Malprobe auf einem Mac: derselbe Rechenkern wie in der iPhone-App, mit echten Gewichten. Misst Dauer und Speicherspitze.
// Sagt nichts über Dauer oder Wärme auf dem iPhone aus.
setbuf(stdout, nil)
let A = CommandLine.arguments, modell = A[1], liste = A[2], ziel = A[3], kodierer = "\(modell)/vae/diffusion_pytorch_model.safetensors"
/// Vorlage aus einem schon gemalten Bild, höchstens 512 Punkte breit oder hoch
func lies(_ p: String) -> Vorlage? {
    guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil), let c = CGImageSourceCreateImageAtIndex(s, 0, nil) else { return nil }
    let f = min(1, 512 / Double(max(c.width, c.height))), b = max(64, Int(Double(c.width) * f) / 16 * 16), h = max(64, Int(Double(c.height) * f) / 16 * 16); var r = [UInt8](repeating: 0, count: b * h * 4)
    guard let x = CGContext(data: &r, width: b, height: h, bitsPerComponent: 8, bytesPerRow: b * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
    x.interpolationQuality = .high; x.draw(c, in: CGRect(x: 0, y: 0, width: b, height: h)); var o = Data(capacity: b * h * 3); for i in 0 ..< b * h { o.append(contentsOf: r[(i * 4) ..< (i * 4 + 3)]) }; return Vorlage(rgb: o, breite: b, hoehe: h)
}
var misslungen = 0
print("RECHNER \(Device.defaultDevice()) \(ProcessInfo.processInfo.physicalMemory / 1_000_000_000) GB")
for z in try String(contentsOfFile: liste, encoding: .utf8).split(separator: "\n") where !z.hasPrefix("#") {
    let t = z.split(separator: "|", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) }
    guard t.count == 6, let b = Int(t[1]), let h = Int(t[2]), let samen = UInt64(t[3]) else { print("Zeile unverständlich"); misslungen += 1; continue }
    let vor = t[4].isEmpty ? [] : t[4].split(separator: ",").compactMap { lies("\(ziel)/\($0).png") }; BonsaiPipeline.spitzeNeu(); let start = Date(); var malen = start
    do {
        let o = try BonsaiPipeline(modelDir: modell).generate(prompt: t[5], height: h, width: b, steps: 4, seed: samen, vorlagen: vor, kodierer: kodierer) { p, _ in if p == .denoising, malen == start { malen = Date() } }
        let ende = Date(), c = CGImage(width: o.width, height: o.height, bitsPerComponent: 8, bitsPerPixel: 24, bytesPerRow: o.width * 3, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: 0), provider: CGDataProvider(data: o.rgb as CFData)!, decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
        let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: "\(ziel)/\(t[0]).png") as CFURL, UTType.png.identifier as CFString, 1, nil)!
        CGImageDestinationAddImage(d, c, nil); CGImageDestinationFinalize(d)
        print("GEMALT \(t[0]) \(b)x\(h) Vorlagen \(vor.count) gesamt \(Int(ende.timeIntervalSince(start))) s, davon Text \(Int(malen.timeIntervalSince(start))) s, Spitze \(BonsaiPipeline.spitzeMB) MB")
    } catch { print("FEHLER \(t[0]) \(error)"); misslungen += 1 }
}
exit(misslungen == 0 ? 0 : 1)
