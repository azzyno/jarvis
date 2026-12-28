import Foundation

// Prüft das Gehör der App mit echten Gewichten auf einem Mac: gleiche Zeichen wie die Referenz in Python, dazu alle Aufnahmen. Sagt nichts über Tempo oder Wärme auf dem iPhone.
setbuf(stdout, nil)
struct Probe: Decodable { let ton: [Float]; let ids: [Int] }; struct Satz: Decodable { let text: String; let ton: String }
let A = CommandLine.arguments, o = URL(fileURLWithPath: A[1]), k = try Kurdischohr(ordner: o), p = try JSONDecoder().decode(Probe.self, from: Data(contentsOf: o.appending(path: "probe.json")))
let r = try k.hoere(p.ton, strahl: 1)[0]; print("REFERENZ \(r.ids == p.ids ? "gleich" : "ANDERS") \(r.text)"); if r.ids != p.ids { print(r.ids, p.ids) }
let f = Wortfolge(try Data(contentsOf: o.appending(path: "folge-ku.bin"))); print("WORTFOLGE", f?.satz("çavên te şîrîn in") ?? 0, f?.satz("çavên te şîrîn hin") ?? 0)
func ed(_ a: [Substring], _ b: [Substring]) -> Int { var d = Array(0 ... b.count); for (i, x) in a.enumerated() { var q = d[0]; d[0] = i + 1; for (j, y) in b.enumerated() { let t = d[j + 1]; d[j + 1] = min(d[j + 1] + 1, d[j] + 1, q + (x == y ? 0 : 1)); q = t } }; return d[b.count] }
let S = try JSONDecoder().decode([Satz].self, from: Data(contentsOf: URL(fileURLWithPath: A[2]))); var w = 0, w2 = 0, n = 0; let t0 = Date(); var ton = 0.0
for s in S.prefix(Int(ProcessInfo.processInfo.environment["ZAHL"] ?? "") ?? 1000) { let d = try Data(contentsOf: URL(fileURLWithPath: A[3]).appending(path: s.ton)), x = d.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }; ton += Double(x.count) / 16000; let L = try k.hoere(x), z = Wortfolge.eben(s.text).split(separator: " "); w += ed(z, Wortfolge.eben(L[0].text).split(separator: " ")); w2 += ed(z, Wortfolge.eben((f?.ordne(L) ?? L)[0].text).split(separator: " ")); n += z.count; print("SATZ|\(s.text)|" + L.map { "\($0.text)~\($0.summe)~\(f?.satz($0.text) ?? 0)" }.joined(separator: "|")) }
print(String(format: "SWIFT %d Sätze: %.1f %% nach Klang, %.1f %% mit Wortfolgen, %.0f s für %.0f s Ton", min(S.count, Int(ProcessInfo.processInfo.environment["ZAHL"] ?? "") ?? 1000), 100 * Double(w) / Double(n), 100 * Double(w2) / Double(n), Date().timeIntervalSince(t0), ton)); exit(r.ids == p.ids ? 0 : 1)
