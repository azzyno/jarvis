import Foundation
import MLX

// Zusatz von JARVIS: dieselbe Modellfamilie in feinerer Auflösung der Gewichte. «Bonsai» ist FLUX.2 klein 4B mit drei Werten je Gewicht, sehr klein, aber gröber.
// Hier dasselbe Modell mit 6 Bit (Black Forest Labs, Apache 2.0, gepackt von mflux-community). Andere Namen, sonst gleich gebaut.

/// Liest eine einzelne Datei (Bonsai) oder einen Ordner mit mehreren Teilen (mflux) und bringt beide auf dieselben Namen.
func ladeMaler(_ pfad: String) throws -> [String: MLXArray] {
    var ordner: ObjCBool = false; guard FileManager.default.fileExists(atPath: pfad, isDirectory: &ordner), ordner.boolValue else { return try loadArrays(url: URL(fileURLWithPath: pfad)) }
    var W: [String: MLXArray] = [:]
    for d in try FileManager.default.contentsOfDirectory(atPath: pfad).filter({ $0.hasSuffix(".safetensors") }).sorted() { for (k, v) in try loadArrays(url: URL(fileURLWithPath: pfad).appending(path: d)) { W[malerName(k)] = v } }
    // Kleine Schichten am Rand rechnet der Kern unverpackt.
    for k in W.keys.filter({ $0.hasSuffix(".scales") }) { let n = String(k.dropLast(7)); guard !n.contains("transformer_blocks."), let g = W[n + ".weight"], let s = W[k], let b = W[n + ".biases"] else { continue }
        let ein = eingang(n); let a = dequantized(g, scales: s, biases: b, groupSize: ein / s.shape[1], bits: g.shape[1] * 32 / ein).asType(.bfloat16); eval(a); W[n + ".weight"] = a; W[k] = nil; W[n + ".biases"] = nil }
    return W
}
/// Rein
func malerName(_ k: String) -> String { var n = k.replacingOccurrences(of: "time_guidance_embed.linear_", with: "time_guidance_embed.timestep_embedder.linear_"); if n.hasPrefix("transformer_blocks."), n.contains(".attn.to_out."), !n.contains(".attn.to_out.0.") { n = n.replacingOccurrences(of: ".attn.to_out.", with: ".attn.to_out.0.") }; return n }
private func eingang(_ n: String) -> Int { n == "x_embedder" ? 128 : n == "context_embedder" ? 7680 : n.hasSuffix("linear_1") ? 256 : 3072 }
