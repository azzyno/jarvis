import Foundation

/// Antworten des Servers als Werte, die auch dann lesbar bleiben, wenn ein Feld fehlt oder neu dazukommt.
@dynamicMemberLookup
enum Wert: Codable, Hashable, Sendable {
    case nichts, wahr(Bool), zahl(Double), text(String), liste([Wert]), objekt([String: Wert])

    init(from d: Decoder) throws {
        let c = try d.singleValueContainer()
        if c.decodeNil() { self = .nichts } else if let b = try? c.decode(Bool.self) { self = .wahr(b) } else if let n = try? c.decode(Double.self) { self = .zahl(n) } else if let s = try? c.decode(String.self) { self = .text(s) } else if let l = try? c.decode([Wert].self) { self = .liste(l) } else { self = .objekt(try c.decode([String: Wert].self)) }
    }
    func encode(to e: Encoder) throws {
        var c = e.singleValueContainer()
        switch self { case .nichts: try c.encodeNil(); case .wahr(let b): try c.encode(b); case .zahl(let n): try c.encode(n); case .text(let s): try c.encode(s); case .liste(let l): try c.encode(l); case .objekt(let o): try c.encode(o) }
    }
    static func lies(_ d: Data) -> Wert? { try? JSONDecoder().decode(Wert.self, from: d) }

    subscript(dynamicMember k: String) -> Wert { self[k] }
    subscript(_ k: String) -> Wert { if case .objekt(let o) = self { return o[k] ?? .nichts }; return .nichts }
    subscript(_ i: Int) -> Wert { let l = l; return l.indices.contains(i) ? l[i] : .nichts }
    var s: String { switch self { case .text(let s): s; case .zahl(let n): n == n.rounded() && abs(n) < 1e15 ? String(Int(n)) : String(n); default: "" } }
    var n: Double? { switch self { case .zahl(let n): n; case .text(let s): Double(s); default: nil } }
    var b: Bool { if case .wahr(let b) = self { return b }; return false }
    var l: [Wert] { if case .liste(let l) = self { return l }; return [] }
    var o: [String: Wert] { if case .objekt(let o) = self { return o }; return [:] }
    /// Für Menschen lesbar, auch bei Listen und Ja oder Nein
    var klar: String { switch self { case .wahr(let b): b ? "ja" : "nein"; case .liste(let l): l.map(\.klar).joined(separator: ", "); case .objekt(let o): o.sorted { $0.key < $1.key }.map { "\($0.key) \($0.value.klar)" }.joined(separator: ", "); default: s } }
    var da: Bool { switch self { case .nichts: false; case .text(let s): !s.isEmpty; case .liste(let l): !l.isEmpty; case .objekt(let o): !o.isEmpty; default: true } }
}

/// Zahlen, wie man sie in der Schweiz liest
enum Lesart {
    static let ort = Locale(identifier: "de_CH")
    static func chf(_ n: Double) -> String { n.formatted(.number.precision(.fractionLength(n == n.rounded() ? 0 : 2)).grouping(.automatic).locale(ort)) + " CHF" }
    static func grad(_ n: Double?) -> String { n.map { "\(Int($0.rounded()))°" } ?? "" }
    static func uhr(_ d: Date) -> String { d.formatted(.dateTime.hour().minute().locale(ort)) }
    static func tag(_ d: Date) -> String { let k = Calendar.current; return k.isDateInToday(d) ? "heute" : k.isDateInTomorrow(d) ? "morgen" : k.isDateInYesterday(d) ? "gestern" : d.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(ort)) }
}
