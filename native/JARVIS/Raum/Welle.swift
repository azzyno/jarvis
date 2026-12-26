import SwiftUI

extension Font { static func j(_ g: CGFloat, _ w: Font.Weight = .light) -> Font { .custom("Geologica", size: g, relativeTo: g > 28 ? .largeTitle : g > 19 ? .title3 : g > 15 ? .body : .footnote).weight(w) } }
extension Color { static let glut = Color(red: 1, green: 0.90, blue: 0.76), leise = Color.white.opacity(0.62), linie = Color.white.opacity(0.14) }

/// Das Zeichen von JARVIS: eine Welle, die atmet, zuhört und spricht. Sie zeichnet nur, wenn sich etwas bewegt.
struct Welle: View {
    var pegel: Float, lage: Charon.Lage
    @Environment(\.accessibilityReduceMotion) private var ruhig
    var body: some View {
        TimelineView(.animation(minimumInterval: lage == .aus ? 1 / 12 : 1 / 60, paused: ruhig && lage == .aus)) { z in
            Canvas { c, g in
                let t = z.date.timeIntervalSinceReferenceDate, n = 7, b = g.width / CGFloat(n * 2 - 1), form: [CGFloat] = [0.26, 0.5, 0.8, 1, 0.74, 0.46, 0.24]
                for i in 0..<n {
                    let p = Double(i) * 0.7, h: CGFloat = switch lage {
                    case .aus: form[i] * (0.62 + 0.06 * sin(t * 1.3 + p))
                    case .verbindet, .denkt: 0.22 + 0.5 * pow(max(0, sin(t * 3.2 - p)), 3)
                    case .hoert: form[i] * (0.34 + 0.05 * sin(t * 2 + p)) + CGFloat(pegel) * (0.4 + 0.3 * sin(t * 13 + p * 2))
                    case .spricht: 0.18 + CGFloat(pegel) * form[i] * (0.95 + 0.35 * sin(t * 17 + p * 3)) }
                    let k = max(0.12, min(1, h)) * g.height; c.fill(Path(roundedRect: CGRect(x: CGFloat(i) * b * 2, y: (g.height - k) / 2, width: b, height: k), cornerRadius: b / 2), with: .color(lage == .aus ? .glut.opacity(0.92) : .glut))
                }
            }
        }.accessibilityHidden(true)
    }
}
