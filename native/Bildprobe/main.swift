import CoreGraphics
import Foundation
import ImageIO
import MLX
import UniformTypeIdentifiers

// Malprobe auf einem Mac: derselbe Rechenkern wie in der iPhone-App, mit echten Gewichten. Misst Dauer und Speicherspitze.
// Sagt nichts über Dauer oder Wärme auf dem iPhone aus.
setbuf(stdout, nil)
let A = CommandLine.arguments, modell = A[1], liste = A[2], ziel = A[3]
var misslungen = 0
print("RECHNER \(Device.defaultDevice()) \(ProcessInfo.processInfo.physicalMemory / 1_000_000_000) GB")
for z in try String(contentsOfFile: liste, encoding: .utf8).split(separator: "\n") where !z.hasPrefix("#") {
    let t = z.split(separator: "|", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) }
    guard t.count == 5, let b = Int(t[1]), let h = Int(t[2]), let samen = UInt64(t[3]) else { print("Zeile unverständlich"); misslungen += 1; continue }
    BonsaiPipeline.spitzeNeu(); let start = Date(); var malen = start
    do {
        let o = try BonsaiPipeline(modelDir: modell).generate(prompt: t[4], height: h, width: b, steps: 4, seed: samen) { p, _ in if p == .denoising, malen == start { malen = Date() } }
        let ende = Date(), c = CGImage(width: o.width, height: o.height, bitsPerComponent: 8, bitsPerPixel: 24, bytesPerRow: o.width * 3, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: 0), provider: CGDataProvider(data: o.rgb as CFData)!, decode: nil, shouldInterpolate: true, intent: .defaultIntent)!
        let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: "\(ziel)/\(t[0]).png") as CFURL, UTType.png.identifier as CFString, 1, nil)!
        CGImageDestinationAddImage(d, c, nil); CGImageDestinationFinalize(d)
        print("GEMALT \(t[0]) \(b)x\(h) gesamt \(Int(ende.timeIntervalSince(start))) s, davon Text \(Int(malen.timeIntervalSince(start))) s, Spitze \(BonsaiPipeline.spitzeMB) MB")
    } catch { print("FEHLER \(t[0]) \(error)"); misslungen += 1 }
}
exit(misslungen == 0 ? 0 : 1)
