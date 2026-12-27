import Foundation
import MLX
import MLXFast

// Zusatz von JARVIS, nicht Teil der übernommenen Vorlage: Bildvorlagen für Bonsai Image / FLUX.2 klein.
// Weg wie in der Referenz (diffusers, Flux2KleinPipeline, Apache 2.0): Bild -> VAE-Kodierer -> 2x2 packen -> normieren ->
// hinter die zu malenden Punkte hängen, mit eigener Zeitachse (10, 20, ...). Das Modell sieht die Vorlage, malt aber nur das neue Bild.

/// Kodiert ein Bild [1,3,H,W] im Bereich -1...1 (H und W durch 16 teilbar) zu Punkten [1, H/16*W/16, 128].
public final class VorlagenKodierer {
    private let g: [String: MLXArray]; private let torch: Bool
    public init(gewichte pfad: String) throws {
        let a = try loadArrays(url: URL(fileURLWithPath: pfad)); g = a.filter { $0.key.hasPrefix("encoder.") || $0.key.hasPrefix("quant_conv.") }
        guard let m = g["encoder.mid_block.resnets.0.conv1.weight"] else { throw VorlagenFehler.gewichte }
        torch = m.shape[2] == m.shape[3]  // [aus, ein, 3, 3] statt [aus, 3, 3, ein]
    }
    private func w(_ k: String) throws -> MLXArray { guard let v = g[k] else { throw VorlagenFehler.fehlt(k) }; return v.asType(.float16) }
    private func falte(_ x: MLXArray, _ k: String, rand: Int, schritt: Int = 1) throws -> MLXArray { var f = try w("\(k).weight"); if torch { f = f.transposed(0, 2, 3, 1) }; return conv2d(x, f, stride: IntOrPair(schritt), padding: IntOrPair(rand)) + (try w("\(k).bias")) }
    private func norm(_ x: MLXArray, _ k: String) throws -> MLXArray {
        let s = x.shape, f = x.reshaped([s[0], s[1] * s[2], 32, s[3] / 32]).asType(.float32), m = f.mean(axes: [1, 3], keepDims: true), i = rsqrt(f.variance(axes: [1, 3], keepDims: true) + 1e-6)
        return (((f - m) * i).reshaped(s) * (try w("\(k).weight")).asType(.float32) + (try w("\(k).bias")).asType(.float32)).asType(.float16)
    }
    private func silu(_ a: MLXArray) -> MLXArray { a * sigmoid(a) }
    private func fertig(_ a: MLXArray) -> MLXArray { autoreleasepool { eval(a) }; return a }
    private func block(_ x: MLXArray, _ p: String) throws -> MLXArray {
        var h = fertig(try falte(silu(try norm(x, "\(p).norm1")), "\(p).conv1", rand: 1)); h = try falte(silu(try norm(h, "\(p).norm2")), "\(p).conv2", rand: 1)
        return fertig((g["\(p).conv_shortcut.weight"] != nil ? try falte(x, "\(p).conv_shortcut", rand: 0) : x) + h)
    }
    private func blick(_ x: MLXArray, _ p: String) throws -> MLXArray {
        let s = x.shape, n = (try norm(x, "\(p).group_norm")).reshaped([s[0], s[1] * s[2], s[3]]), aus = g["\(p).to_out.0.weight"] != nil ? "to_out.0" : "to_out"
        func lin(_ a: MLXArray, _ k: String) throws -> MLXArray { matmul(a, (try w("\(p).\(k).weight")).transposed()) + (try w("\(p).\(k).bias")) }
        func kopf(_ k: String) throws -> MLXArray { (try lin(n, k)).expandedDimensions(axis: 1) }
        let a = MLXFast.scaledDotProductAttention(queries: try kopf("to_q"), keys: try kopf("to_k"), values: try kopf("to_v"), scale: 1 / Float(s[3]).squareRoot(), mask: nil)
        return fertig(x + (try lin(a.squeezed(axis: 1), aus)).reshaped(s))
    }
    public func kodiere(_ bild: MLXArray, mittel: MLXArray, varianz: MLXArray) throws -> MLXArray {
        var x = try falte(bild.asType(.float16).transposed(0, 2, 3, 1), "encoder.conv_in", rand: 1)
        for b in 0 ..< 4 {
            for r in 0 ..< 2 { x = try block(x, "encoder.down_blocks.\(b).resnets.\(r)") }
            if b < 3 { x = padded(x, widths: [IntOrPair(0), IntOrPair((0, 1)), IntOrPair((0, 1)), IntOrPair(0)]); x = fertig(try falte(x, "encoder.down_blocks.\(b).downsamplers.0.conv", rand: 0, schritt: 2)) }
        }
        x = try block(x, "encoder.mid_block.resnets.0"); x = try blick(x, "encoder.mid_block.attentions.0"); x = try block(x, "encoder.mid_block.resnets.1")
        x = try falte(silu(try norm(x, "encoder.conv_norm_out")), "encoder.conv_out", rand: 1); if g["quant_conv.weight"] != nil { x = try falte(x, "quant_conv", rand: 0) }
        let h = x.shape[1], b = x.shape[2]; var z = x[0..., 0..., 0..., 0 ..< 32].transposed(0, 3, 1, 2).asType(.float32)  // Mittelwert der Verteilung, keine Zufallsziehung
        z = z.reshaped([1, 32, h / 2, 2, b / 2, 2]).transposed(0, 1, 3, 5, 2, 4).reshaped([1, 128, h / 2, b / 2])
        z = (z - mittel.reshaped([1, 128, 1, 1]).asType(.float32)) / sqrt(varianz.reshaped([1, 128, 1, 1]).asType(.float32) + 1e-4)
        let p = z.reshaped([1, 128, (h / 2) * (b / 2)]).transposed(0, 2, 1).asType(.bfloat16); eval(p); return p
    }
}
public enum VorlagenFehler: Error { case gewichte, fehlt(String), masse }

/// Ein Bild als Zahlen, zeilenweise, drei Bytes je Punkt.
public struct Vorlage: Sendable { public let rgb: Data, breite: Int, hoehe: Int; public init(rgb: Data, breite: Int, hoehe: Int) { self.rgb = rgb; self.breite = breite; self.hoehe = hoehe }
    func feld() throws -> MLXArray { guard breite % 16 == 0, hoehe % 16 == 0, breite >= 64, hoehe >= 64, rgb.count == breite * hoehe * 3 else { throw VorlagenFehler.masse }; return MLXArray(rgb, [1, hoehe, breite, 3], type: UInt8.self).asType(.float32).transposed(0, 3, 1, 2) / 127.5 - 1 }
}
/// Ortsangaben einer Vorlage: gleiche Lage im Raum, aber eigene Zeit, damit das Modell sie vom neuen Bild unterscheidet.
public func vorlagenIds(_ h: Int, _ b: Int, nummer: Int) -> MLXArray { var z = [Int32](); z.reserveCapacity(h * b * 4); for y in 0 ..< h { for x in 0 ..< b { z += [Int32(10 + 10 * nummer), Int32(y), Int32(x), 0] } }; return MLXArray(z, [h * b, 4]) }

public extension BonsaiPipeline {
    /// Speicherspitze seit dem letzten Zurücksetzen, in Megabyte. Gezählt wird der ganze Speicher der App, wie iOS ihn begrenzt, nicht nur der des Rechenkerns.
    static var spitzeMB: Int { Speicherwache.eins.stopp() / 1_000_000 }
    static func spitzeNeu() { Speicherwache.eins.start() }
}

/// Liest zehnmal je Sekunde den Speicherbedarf der App und merkt sich den höchsten Wert
final class Speicherwache: @unchecked Sendable {
    static let eins = Speicherwache(); private let s = NSLock(); private var hoch = 0; private var uhr: DispatchSourceTimer?
    static func jetzt() -> Int { var i = task_vm_info_data_t(), n = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size); let r = withUnsafeMutablePointer(to: &i) { $0.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &n) } }; return r == KERN_SUCCESS ? Int(i.phys_footprint) : 0 }
    func start() { s.lock(); defer { s.unlock() }; uhr?.cancel(); hoch = Self.jetzt(); let u = DispatchSource.makeTimerSource(queue: .global(qos: .utility)); u.schedule(deadline: .now(), repeating: .milliseconds(100)); u.setEventHandler { [weak self] in guard let self else { return }; let w = Self.jetzt(); self.s.lock(); self.hoch = max(self.hoch, w); self.s.unlock() }; u.resume(); uhr = u }
    func stopp() -> Int { s.lock(); defer { s.unlock() }; uhr?.cancel(); uhr = nil; hoch = max(hoch, Self.jetzt()); return hoch }
}
