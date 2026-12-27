import Foundation
import MLX

// Zusatz von JARVIS: gezielt ändern statt neu malen. Nur was unter der Maske liegt, wird gemalt; der Rest wird in jedem Schritt auf das Original zurückgeholt.
// Verfahren wie «RePaint» (Lugmayr u. a., 2022), übertragen auf den geraden Weg dieses Modells: bekannt(s) = (1-s) · Original + s · Rauschen.

/// Bild und Maske in gleicher Grösse, Seiten durch 16 teilbar. Maske: 0 bleibt, 255 wird neu.
public struct Flicken: Sendable {
    public let bild: Vorlage, maske: Data
    public init?(bild: Vorlage, maske: Data) { guard maske.count == bild.breite * bild.hoehe, bild.breite % 16 == 0, bild.hoehe % 16 == 0 else { return nil }; self.bild = bild; self.maske = maske }
    /// Je Bildpunkt des Modells (16 mal 16): neu, sobald ein Achtel davon betroffen ist
    public func punkte() -> [Float] { let b = bild.breite / 16, h = bild.hoehe / 16; var r = [Float](repeating: 0, count: b * h); maske.withUnsafeBytes { (m: UnsafeRawBufferPointer) in for y in 0 ..< h { for x in 0 ..< b { var s = 0; for j in 0 ..< 16 { for i in 0 ..< 16 { s += Int(m[(y * 16 + j) * bild.breite + x * 16 + i]) } }; r[y * b + x] = s > 255 * 32 ? 1 : 0 } } }; return r }
    /// Das Gemalte an die Umgebung anpassen: Im Ring um die Maske kennt man beide Bilder. Der mittlere Unterschied je Farbe ist der Farbstich und wird abgezogen.
    public func angleichen(_ neu: Data) -> Data {
        let n = bild.breite * bild.hoehe; guard neu.count == n * 3 else { return neu }; var d = [0, 0, 0], z = 0; let b = bild.breite, h = bild.hoehe, P = punkte(), pb = b / 16
        for y in 0 ..< h { for x in 0 ..< b { let px = x / 16, py = y / 16; guard P[py * pb + px] == 0 else { continue }; var nah = false; for (i, j) in [(-1, 0), (1, 0), (0, -1), (0, 1)] { let q = px + i, w = py + j; if q >= 0, w >= 0, q < pb, w < h / 16, P[w * pb + q] == 1 { nah = true; break } }; guard nah else { continue }; let k = (y * b + x) * 3; for c in 0 ..< 3 { d[c] += Int(bild.rgb[bild.rgb.startIndex + k + c]) - Int(neu[neu.startIndex + k + c]) }; z += 1 } }
        guard z > 0 else { return neu }; let s = d.map { max(-24, min(24, Int((Double($0) / Double(z)).rounded()))) }; var o = [UInt8](neu); for i in 0 ..< n { for c in 0 ..< 3 { o[i * 3 + c] = UInt8(max(0, min(255, Int(o[i * 3 + c]) + s[c]))) } }; return Data(o)
    }
    /// Ausserhalb der Maske Byte für Byte das Original, dazwischen ein weicher Übergang
    public func einsetzen(_ neu: Data) -> Data { let a = angleichen(neu); guard a.count == bild.rgb.count else { return bild.rgb }; var o = [UInt8](bild.rgb); let m = [UInt8](maske), q = [UInt8](a); for i in 0 ..< m.count where m[i] > 0 { let w = Int(m[i]); for c in 0 ..< 3 { o[i * 3 + c] = UInt8((Int(o[i * 3 + c]) * (255 - w) + Int(q[i * 3 + c]) * w + 127) / 255) } }; return Data(o) }
}
/// Was in jedem Schritt auf das Original zurückgeholt wird
struct Halten { let original: MLXArray, neu: MLXArray
    func setze(_ x: MLXArray, rauschen: MLXArray, sigma: Float) -> MLXArray { let b = ((1 - sigma) * original.asType(.float32) + sigma * rauschen.asType(.float32)).asType(x.dtype); return neu * x + (1 - neu) * b }
}
