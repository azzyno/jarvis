import Foundation
import MLX
import MLXFast
import MLXNN

/// Kurmancî verstehen auf dem Gerät: omniASR-LLM-1B-v2 von Meta (Apache 2.0), verkleinert für Apple-Chips. Aufnahme rein, Lesarten raus. Es geht nichts ins Netz.
/// Dieselbe Rechnung wie `omni_mlx.py` im Zweig «proben». `probe.json` prüft beide gegeneinander.
public final class Kurdischohr {
    public struct Lesart: Equatable { public let text: String; public let wert, summe: Float; public let ids: [Int]; public init(text: String, wert: Float, summe: Float, ids: [Int]) { self.text = text; self.wert = wert; self.summe = summe; self.ids = ids } }
    struct Worte: Decodable { let nach: [Int]; let ende: Int; let sprachen: [String: Int]; let worte: [String]; let bit, bit_ohr: Int }
    public enum Panne: Error { case fehlt(String), leer }
    private var G: [String: MLXArray]; let W: Worte
    private static let schichten = 48, koepfe = 16, breite = 1280, kern = [10, 3, 3, 3, 3, 2, 2], schritt = [5, 2, 2, 2, 2, 2, 2], textSchichten = 12, textKoepfe = 8, textKopf = 512
    private typealias Speicher = (MLXArray, MLXArray)
    public init(ordner: URL) throws { W = try JSONDecoder().decode(Worte.self, from: Data(contentsOf: ordner.appending(path: "worte.json"))); G = try loadArrays(url: ordner.appending(path: "gewichte.safetensors")); for k in ["ohr.layers.47.attention.q_proj.weight", "text.layers.11.mlp.down_proj.weight", "kopf.weight", "bruecke.weight"] where G[k] == nil { throw Panne.fehlt(k) }; GPU.set(cacheLimit: 64 * 1024 * 1024) }

    private func g(_ k: String) -> MLXArray { G[k]! }
    private func lin(_ n: String, _ x: MLXArray) -> MLXArray { let y = G[n + ".scales"].map { quantizedMatmul(x, g(n + ".weight"), scales: $0, biases: g(n + ".biases"), transpose: true, groupSize: 64, bits: n.hasPrefix("ohr") ? W.bit_ohr : W.bit) } ?? matmul(x, g(n + ".weight").T); return G[n + ".bias"].map { y + $0 } ?? y }
    private func ln(_ n: String, _ x: MLXArray) -> MLXArray { MLXFast.layerNorm(x, weight: g(n + ".weight"), bias: g(n + ".bias"), eps: 1e-5) }
    private func rms(_ n: String, _ x: MLXArray) -> MLXArray { MLXFast.rmsNorm(x, weight: g(n + ".weight"), eps: 1e-5) }

    /// Mittelwert null, Streuung eins, wie beim Lernen. Rein, unit-getestet.
    public static func gleiche(_ t: [Float]) -> [Float] { guard !t.isEmpty else { return t }; let n = Double(t.count), m = t.reduce(0) { $0 + Double($1) } / n, v = t.reduce(0) { $0 + (Double($1) - m) * (Double($1) - m) } / n, s = 1 / (v + 1e-5).squareRoot(); return t.map { Float((Double($0) - m) * s) } }
    private func ohr(_ ton: [Float]) -> MLXArray {
        var x = MLXArray(Self.gleiche(ton), [1, ton.count, 1]).asType(.float16)
        for i in 0 ..< Self.kern.count { let n = "ohr.subsampling.conv_layers.\(i)."; x = gelu(ln(n + "layer_norm", conv1d(x, g(n + "conv.weight"), stride: Self.schritt[i]) + g(n + "conv.bias"))) }
        x = lin("ohr.subsampling.projection", ln("ohr.subsampling.layer_norm", x)); let L = x.dim(1)
        x = x + gelu((conv1d(x, g("ohr.encode_positions.conv.weight"), padding: 64, groups: 16) + g("ohr.encode_positions.conv.bias"))[0..., 0 ..< L]); let H = Self.koepfe, d = Self.breite / H
        for i in 0 ..< Self.schichten { let n = "ohr.layers.\(i).", h = ln(n + "layer_norm", x); func k(_ c: String) -> MLXArray { lin(n + "attention.\(c)_proj", h).reshaped([1, L, H, d]).transposed(0, 2, 1, 3) }
            let a = MLXFast.scaledDotProductAttention(queries: k("q"), keys: k("k"), values: k("v"), scale: 1 / Float(d).squareRoot(), mask: nil); x = x + lin(n + "attention.out_proj", a.transposed(0, 2, 1, 3).reshaped([1, L, -1]))
            x = x + lin(n + "feed_forward.output_dense", gelu(lin(n + "feed_forward.intermediate_dense", ln(n + "final_layer_norm", x)))); if i % 8 == 7 { eval(x) } }
        return lin("bruecke", ln("ohr.layer_norm", x))
    }
    private func text(_ e: MLXArray, _ K: inout [Speicher?]) -> MLXArray {
        var x = e; let B = x.dim(0), L = x.dim(1), o = K[0]?.0.dim(2) ?? 0, H = Self.textKoepfe, d = Self.textKopf
        for i in 0 ..< Self.textSchichten { let n = "text.layers.\(i).", h = rms(n + "input_layernorm", x); func p(_ c: String) -> MLXArray { lin(n + "self_attn.\(c)_proj", h).reshaped([B, L, H, d]).transposed(0, 2, 1, 3) }; /* Mehrere Sätze zugleich als weitere Köpfe: Bei einem einzelnen Zeichen dreht der Rechenkern sonst nur den ersten Satz richtig. */ func dreh(_ y: MLXArray) -> MLXArray { MLXFast.RoPE(y.reshaped([1, B * H, L, d]), dimensions: d, traditional: false, base: 10000, scale: 1, offset: o).reshaped([B, H, L, d]) }
            let q = dreh(p("q")); var k = dreh(p("k")), v = p("v"); if let c = K[i] { k = concatenated([c.0, k], axis: 2); v = concatenated([c.1, v], axis: 2) }; K[i] = (k, v)
            let a = MLXFast.scaledDotProductAttention(queries: q, keys: k, values: v, scale: 1 / Float(d).squareRoot(), mask: L > 1 ? .causal : .none); x = x + lin(n + "self_attn.o_proj", a.transposed(0, 2, 1, 3).reshaped([B, L, -1])); let m = rms(n + "post_attention_layernorm", x); x = x + lin(n + "mlp.down_proj", silu(lin(n + "mlp.gate_proj", m)) * lin(n + "mlp.up_proj", m)) }
        let y = lin("kopf", rms("text.norm", x[0..., (L - 1) ..< L])).reshaped([B, -1]).asType(.float32); return y - logSumExp(y, axis: -1, keepDims: true)
    }
    private func wort(_ ids: [Int]) -> MLXArray { take(g("text.embed_tokens.weight"), MLXArray(ids.map(Int32.init)), axis: 0) }
    /// ton: 16 kHz, mono, höchstens 30 Sekunden. Strahlsuche: verfolgt mehrere Sätze zugleich, der beste zuerst.
    public func hoere(_ ton: [Float], sprache: String = "ku", strahl: Int = 8, laenge: Int = 200) throws -> [Lesart] {
        guard ton.count > 4000 else { throw Panne.leer }; var ton = ton; if ton.count > 480_000 { ton = Array(ton.prefix(480_000)) }; var nach = W.nach; if let s = W.sprachen[sprache], let i = nach.firstIndex(where: { W.sprachen.values.contains($0) }) { nach[i] = s }
        var K = [Speicher?](repeating: nil, count: Self.textSchichten); let y = text(concatenated([ohr(ton), wort(nach).expandedDimensions(axis: 0)], axis: 1), &K); eval(y); let z = y[0].asArray(Float.self), start = z.indices.sorted { z[$0] > z[$1] }.prefix(strahl)
        typealias Satz = (ids: [Int], wert: Float); var fertig = start.filter { $0 == W.ende }.map { Satz([$0], z[$0]) }, S = start.filter { $0 != W.ende }.map { Satz([$0], z[$0]) }; K = K.map { k in k.map { (repeated($0.0, count: S.count, axis: 0), repeated($0.1, count: S.count, axis: 0)) } }; func je(_ s: Satz) -> Float { s.wert / Float(s.ids.count) }
        for _ in 0 ..< laenge { if S.isEmpty { break }; if fertig.count >= strahl { let grenze = fertig.map(je).sorted(by: >)[strahl - 1]; if S.map(je).max()! < grenze { break } }
            let Y = text(wort(S.map { $0.ids.last! }).expandedDimensions(axis: 1), &K); eval(Y); let V = Y.dim(1), F = Y.asArray(Float.self); var T: [(Float, Int, Int)] = []
            for b in S.indices { let zeile = F[(b * V) ..< ((b + 1) * V)]; var top: [(Float, Int)] = []; for (t, w) in zeile.enumerated() { if top.count < 2 * strahl { top.append((w, t)); if top.count == 2 * strahl { top.sort { $0.0 > $1.0 } } } else if w > top[top.count - 1].0 { var i = top.count - 1; while i > 0, top[i - 1].0 < w { top[i] = top[i - 1]; i -= 1 }; top[i] = (w, t) } }; T += top.map { ($0.0 + S[b].wert, b, $0.1) } }
            T.sort { $0.0 > $1.0 }; var N: [Satz] = [], von: [Int] = []; for (w, b, t) in T.prefix(2 * strahl) { let s = Satz(S[b].ids + [t], w); if t == W.ende { fertig.append(s) } else if N.count < strahl { N.append(s); von.append(b) } }
            S = N; guard !von.isEmpty else { break }; let ix = MLXArray(von.map(Int32.init)); K = K.map { k in k.map { (take($0.0, ix, axis: 0), take($0.1, ix, axis: 0)) } }; eval(K.flatMap { [$0!.0, $0!.1] }) }
        return (fertig.isEmpty ? S : fertig).sorted { je($0) > je($1) }.prefix(strahl).map { s in let i = s.ids.filter { $0 != W.ende }; return Lesart(text: Self.satz(i.map { $0 < W.worte.count ? W.worte[$0] : "" }), wert: je(s), summe: s.wert, ids: i) }
    }
    /// Das Modell schreibt Buchstabe um Buchstabe. Steuerzeichen fallen weg. Rein, unit-getestet.
    public static func satz(_ T: [String]) -> String { T.filter { !($0.hasPrefix("<") && $0.hasSuffix(">")) }.joined().trimmingCharacters(in: .whitespaces) }
    public func frei() { G = [:]; GPU.clearCache() }
}
