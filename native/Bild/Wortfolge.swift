import Foundation

/// Wie gut passen Wörter auf Kurmancî zusammen? Dieselbe Zähltabelle wie im Browser (`folge-ku.bin`, aus FineWeb-2, ODC-By). Ordnet die Lesarten des Gehörs neu.
/// An 250 fremden Aufnahmen, eingestellt an der einen und gemessen an der anderen Hälfte: 14,7 auf rund 13,4 Prozent falsche Wörter.
public final class Wortfolge {
    private var W: [String: Int] = [:], C: [Double] = [], N = 0.0, an = 0, G = 0; private var K: [UInt32] = [], V: [UInt8] = []; private static let B = 1_048_576, fremdNr = 1_048_574
    public static let anteil: Float = 0.5
    public init?(_ d: Data, eigene: [String] = ["jarvis", "bern", "onlyhair", "nexora", "xwîn", "serîno", "zurich", "thun", "köniz"], namen: [String] = []) {
        guard d.count > 12 else { return nil }; let kopf = d.withUnsafeBytes { p in (0 ..< 3).map { p.loadUnaligned(fromByteOffset: $0 * 4, as: UInt32.self) } }; guard kopf[0] == 0x4b55_4631 else { return nil }; let tl = Int(kopf[1]); G = Int(kopf[2]); guard d.count >= 12 + tl + G * 5 else { return nil }
        for z in String(decoding: d.subdata(in: 12 ..< 12 + tl), as: UTF8.self).split(separator: "\n") { guard let k = z.lastIndex(of: " "), let c = Int(z[z.index(after: k)...], radix: 36) else { continue }; W[String(z[..<k])] = C.count; C.append(Double(c)); N += Double(c) }
        an = C.count; K = d.withUnsafeBytes { p in (0 ..< G).map { p.loadUnaligned(fromByteOffset: 12 + tl + $0 * 4, as: UInt32.self) } }; V = [UInt8](d.subdata(in: 12 + tl + G * 4 ..< 12 + tl + G * 5)); C.append(0); for w in eigene { if let i = W[w] { C[i] = max(C[i], N * 2e-5) } else { W[w] = C.count; C.append(N * 2e-4) } }
        /* Namen aus seinem Adressbuch: bekannt, aber selten. So gewinnen sie gegen Unsinn, nicht gegen gewöhnliche Wörter */
        for w in Self.namen(namen) { if W[w] != nil { continue }; W[w] = C.count; C.append(N * 2e-5) }
    }
    /// Einzelne Namen, klein, ohne Zeichen, höchstens 2000. Rein, unit-getestet.
    public static func namen(_ L: [String]) -> [String] { var da = Set<String>(); return L.flatMap { eben($0).split(separator: " ").map(String.init) }.filter { $0.count > 2 && da.insert($0).inserted }.prefix(2000).map { $0 } }
    static func misch(_ x: Int, _ y: Int, _ w: Int, _ s: UInt32) -> UInt32 { func m(_ a: Int, _ b: UInt32) -> UInt32 { UInt32(truncatingIfNeeded: a) &* b }; var k = m(x + 1, 0x9E37_79B1) ^ m(y + 7, 0x85EB_CA6B) ^ m(w + 13, 0xC2B2_AE35) ^ s; k ^= k >> 15; k = k &* 0x2C1B_3C6D; k ^= k >> 12; k = k &* 0x297A_2D39; return k ^ (k >> 15) }
    private func wert(_ x: Int, _ y: Int, _ w: Int) -> Double? { var i = Int(Self.misch(x, y, w, 0x123_4567)) % G; var f = Self.misch(w, x, y, 0x765_4321); if f == 0 { f = 1 }; while V[i] != 0 { if K[i] == f { return -Double(Int(V[i]) - 1) / 16 }; i = (i + 1) % G }; return nil }
    private func p(_ a: Int, _ b: Int, _ w: String) -> Double { guard let i = W[w] else { return -7 - 1.5 * Double(w.utf16.count) }; let u = log((C[i] + 0.5) / N); return wert(a, b, i) ?? wert(Self.B - 1, b, i).map { $0 - 0.92 } ?? u - 1.84 }
    /// Wahrscheinlichkeit des ganzen Satzes, logarithmisch
    public func satz(_ t: String) -> Double { var a = an, b = an, s = 0.0; for w in Self.eben(t).split(separator: " ").map(String.init) { s += p(a, b, w); a = b; b = W[w] ?? Self.fremdNr }; return s }
    public static func eben(_ t: String) -> String { t.lowercased().replacingOccurrences(of: "’", with: "'").replacingOccurrences(of: "í", with: "î").replacingOccurrences(of: #"[^\p{L}' ]"#, with: " ", options: .regularExpression).replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression).trimmingCharacters(in: .whitespaces) }
    /// Klang und Sprache zusammen. Doppelte fallen weg, die beste zuerst.
    public func ordne(_ L: [Kurdischohr.Lesart]) -> [Kurdischohr.Lesart] { var da = Set<String>(); return L.map { ($0, Double($0.summe) + Double(Self.anteil) * satz($0.text)) }.sorted { $0.1 > $1.1 }.map(\.0).filter { da.insert(Self.eben($0.text)).inserted } }
}
