import Foundation
enum Kurdischohr { struct Lesart: Equatable { let text: String; let wert, summe: Float; let ids: [Int] } }
let f = Wortfolge(try Data(contentsOf: URL(fileURLWithPath: "folge-ku.bin")))!, A = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: "../gehoer/mlx-4-4-strahl8.json"))) as! [[Any]]
func ed(_ a: [Substring], _ b: [Substring]) -> Int { var d = Array(0 ... b.count); for (i, x) in a.enumerated() { var q = d[0]; d[0] = i + 1; for (j, y) in b.enumerated() { let t = d[j + 1]; d[j + 1] = min(d[j + 1] + 1, d[j] + 1, q + (x == y ? 0 : 1)); q = t } }; return d[b.count] }
for zahl in [60, 250] { var w = 0, w2 = 0, n = 0
    for z in A.prefix(zahl) { let r = Wortfolge.eben(z[1] as! String).split(separator: " "), L = (z[2] as! [[Any]]).map { Kurdischohr.Lesart(text: $0[0] as! String, wert: 0, summe: ($0[1] as! NSNumber).floatValue, ids: []) }, b = f.ordne(L)[0].text; w += ed(r, Wortfolge.eben(L[0].text).split(separator: " ")); w2 += ed(r, Wortfolge.eben(b).split(separator: " ")); n += r.count; if zahl == 60 { print("SATZ|\(z[0])|\(b)|" + L.map { String(format: "%.3f", f.satz($0.text)) }.joined(separator: " ")) } }
    print(String(format: "FOLGE %d: %.1f nach Klang, %.1f mit Wortfolgen", zahl, 100 * Double(w) / Double(n), 100 * Double(w2) / Double(n))) }
