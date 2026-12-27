import PhotosUI
import SwiftUI
import Vision

/// Ein fester Gegenstand des Boss: sein Auto, ein Produkt, ein Raum, ein Logo. Liegt nur auf diesem iPhone. Bilder von echten Menschen nimmt die Sammlung nicht an.
struct Muster: Codable, Identifiable, Equatable {
    enum Art: String, Codable, CaseIterable, Identifiable { case fahrzeug = "Fahrzeug", produkt = "Produkt", raum = "Raum", logo = "Logo", figur = "Erfundene Figur"; var id: String { rawValue }
        /// So weiss das Modell, dass genau dieses Ding gemeint ist
        var auftrag: String { switch self { case .fahrzeug: ", the exact same car as in the reference images, identical body shape, paint colour, wheels and lights"; case .produkt: ", the exact same product as in the reference images, identical shape, colour and material"; case .raum: ", the exact same room as in the reference images, identical layout and materials"; case .figur: ", the same invented character as in the reference images"; case .logo: "" } } }
    var id = UUID().uuidString; var name: String; var art: Art; var bilder: [String]; var marke: Marke = .frei
    /// Kommt der Gegenstand im Satz vor? «mein Audi vor dem Münster» meint «Audi S3». Rein, unit-getestet.
    static func gemeint(_ t: String, _ M: [Muster]) -> [Muster] { let f = { (s: String) in Set(s.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil).split { !$0.isLetter && !$0.isNumber }.map(String.init).filter { $0.count > 2 }) }, W = f(t); let T = M.map { ($0, f($0.name).intersection(W).count) }.filter { $0.1 > 0 }, max = T.map(\.1).max() ?? 0; return T.filter { $0.1 == max }.map(\.0) }
    /// Vier Ansichten desselben Gegenstands, damit eine Serie zusammengehört
    static func ansichten(_ a: Art) -> [String] { switch a { case .fahrzeug: ["three-quarter front view", "pure side profile", "three-quarter rear view", "close detail of front wheel and headlight"]; case .raum: ["wide view", "view from the entrance", "calm corner", "close detail of the materials"]; default: ["front view", "three-quarter view", "in use in a fitting place", "close detail"] } }
}
@MainActor @Observable final class MusterLager {
    static let eins = MusterLager(); private(set) var alle: [Muster] = []; private(set) var fehler: String?; private(set) var prueft = false; @ObservationIgnored let ordner: URL
    init(ordner: URL = URL.applicationSupportDirectory.appending(path: "Muster")) { self.ordner = ordner; try? FileManager.default.createDirectory(at: ordner, withIntermediateDirectories: true); alle = (try? JSONDecoder().decode([Muster].self, from: Data(contentsOf: ordner.appending(path: "liste.json")))) ?? [] }
    private func sichere() { try? JSONEncoder().encode(alle).write(to: ordner.appending(path: "liste.json"), options: [.atomic, .completeFileProtection]) }
    func bilder(_ m: Muster) -> [UIImage] { m.bilder.compactMap { UIImage(contentsOfFile: ordner.appending(path: $0).path) } }
    /// Prüft jedes Bild: keine Menschen, Kontrollschild unkenntlich. Erst dann wird gespeichert.
    @discardableResult func neu(_ name: String, _ art: Muster.Art, _ B: [UIImage], marke: Marke = .frei, erfunden: Bool = false) async -> Muster? {
        fehler = nil; let n = name.trimmingCharacters(in: .whitespacesAndNewlines); guard n.count > 1, !B.isEmpty else { fehler = "Es braucht einen Namen und mindestens ein Bild."; return nil }; prueft = true; defer { prueft = false }; var L: [String] = []
        for b in B.prefix(3) { if !(art == .figur && erfunden) { if art == .figur { fehler = "Figuren nehme ich nur aus Bildern, die JARVIS selbst erfunden hat."; return nil }; if await Maler.zeigtMenschen(b) { fehler = "Auf einem Bild ist ein Mensch. Echte Menschen kommen nicht in die Sammlung."; return nil } }
            let k = art == .fahrzeug ? await Self.ohneSchild(b) : b, g = Self.kleiner(k, art == .logo ? 1600 : 1536, deckend: art != .logo); guard let d = art == .logo ? g.pngData() : g.jpegData(compressionQuality: 0.92) else { continue }; let f = UUID().uuidString + (art == .logo ? ".png" : ".jpg"); if (try? d.write(to: ordner.appending(path: f), options: .completeFileProtection)) != nil { L.append(f) } }
        guard !L.isEmpty else { fehler = "Die Bilder liessen sich nicht sichern."; return nil }; let m = Muster(name: n, art: art, bilder: L, marke: marke); alle.append(m); sichere(); return m
    }
    func loesche(_ m: Muster) { m.bilder.forEach { try? FileManager.default.removeItem(at: ordner.appending(path: $0)) }; alle.removeAll { $0.id == m.id }; sichere() }
    nonisolated static func kleiner(_ u: UIImage, _ kante: CGFloat, deckend: Bool) -> UIImage { let g = CGSize(width: u.size.width * u.scale, height: u.size.height * u.scale), f = min(1, kante / max(g.width, g.height, 1)), z = CGSize(width: (g.width * f).rounded(), height: (g.height * f).rounded()), k = UIGraphicsImageRendererFormat(); k.scale = 1; k.opaque = deckend; k.preferredRange = .standard; return UIGraphicsImageRenderer(size: z, format: k).image { _ in u.draw(in: .init(origin: .zero, size: z)) } }
    /// Schweizer Kontrollschild: zwei Buchstaben, ein bis sechs Ziffern. Rein, unit-getestet.
    nonisolated static func istSchild(_ t: String) -> Bool { t.uppercased().replacingOccurrences(of: #"[^A-Z0-9]"#, with: "", options: .regularExpression).range(of: #"^(?:AG|AI|AR|BE|BL|BS|FR|GE|GL|GR|JU|LU|NE|NW|OW|SG|SH|SO|SZ|TG|TI|UR|VD|VS|ZG|ZH)\d{1,6}$"#, options: .regularExpression) != nil }
    nonisolated static func ohneSchild(_ u: UIImage) async -> UIImage { await Task.detached { let k = kleiner(u, 2400, deckend: true); guard let c = k.cgImage else { return u }; let r = VNRecognizeTextRequest(); r.recognitionLevel = .accurate; r.usesLanguageCorrection = false; try? VNImageRequestHandler(cgImage: c).perform([r]); let F = (r.results ?? []).filter { $0.topCandidates(3).contains { istSchild($0.string) } }.map(\.boundingBox); guard !F.isEmpty else { return k }; let g = k.size, f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; return UIGraphicsImageRenderer(size: g, format: f).image { x in k.draw(at: .zero); UIColor(white: 0.93, alpha: 1).setFill(); for b in F { x.fill(CGRect(x: b.minX * g.width, y: (1 - b.maxY) * g.height, width: b.width * g.width, height: b.height * g.height).insetBy(dx: -b.width * g.width * 0.06, dy: -b.height * g.height * 0.12)) } } }.value }
}

/// Die Sammlung im Studio: antippen heisst verwenden
struct MusterLeiste: View {
    @Binding var gewaehlt: Set<String>; let marke: Marke; @State private var lager = MusterLager.eins; @State private var neu = false
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Meine Vorlagen").font(.j(16)).foregroundStyle(Color.leise)
            ScrollView(.horizontal) { HStack(alignment: .top, spacing: 14) {
                ForEach(lager.alle) { m in let an = gewaehlt.contains(m.id); Button { if an { gewaehlt.remove(m.id) } else { gewaehlt.insert(m.id) } } label: { VStack(spacing: 6) { if let b = lager.bilder(m).first { if m.art == .logo { Image(uiImage: b).resizable().scaledToFit().padding(10).frame(width: 84, height: 84) } else { Image(uiImage: b).resizable().scaledToFill().frame(width: 84, height: 84) } }; Text(m.name).font(.j(13)).lineLimit(1).frame(maxWidth: 84) }.clipShape(.rect(cornerRadius: 14)).overlay(alignment: .top) { RoundedRectangle(cornerRadius: 14).stroke(an ? Color.glut : .clear, lineWidth: 2).frame(width: 84, height: 84) } }.buttonStyle(.plain).accessibilityAddTraits(an ? .isSelected : []).contextMenu { Button("Löschen", systemImage: "trash", role: .destructive) { gewaehlt.remove(m.id); lager.loesche(m) } } }
                Button { neu = true } label: { VStack(spacing: 6) { Image(systemName: "plus").font(.system(size: 24, weight: .light)).frame(width: 84, height: 84).glassEffect(.regular.interactive(), in: .rect(cornerRadius: 14)); Text("Neu").font(.j(13)) } }.buttonStyle(.plain).accessibilityIdentifier("muster-neu") } }.scrollIndicators(.hidden)
        }.padding(.top, 16).sheet(isPresented: $neu) { MusterNeu(marke: marke) { gewaehlt.insert($0.id) }.presentationDetents([.medium, .large]).presentationBackground(.ultraThinMaterial) }
    }
}
struct MusterNeu: View {
    let marke: Marke; let fertig: (Muster) -> Void; @Environment(\.dismiss) private var zu; @State private var name = ""; @State private var art = Muster.Art.fahrzeug; @State private var wahl: [PhotosPickerItem] = []; @State private var bilder: [UIImage] = []; @State private var lager = MusterLager.eins
    var body: some View {
        ScrollView { VStack(alignment: .leading, spacing: 16) {
            Text("Was soll ich mir merken?").font(.j(28)); TextField("Name, zum Beispiel Audi S3", text: $name).font(.j(20)).accessibilityIdentifier("muster-name"); Strich()
            Picker("Art", selection: $art) { ForEach(Muster.Art.allCases.filter { $0 != .figur }) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented)
            PhotosPicker(bilder.isEmpty ? "Ein bis drei Bilder wählen" : "\(bilder.count) Bilder gewählt", selection: $wahl, maxSelectionCount: 3, matching: .images).font(.j(17)).foregroundStyle(Color.glut).frame(minHeight: 44)
            if let f = lager.fehler { Hinweis(f) }
            Button(lager.prueft ? "Ich prüfe die Bilder …" : "Merken") { Task { if let m = await lager.neu(name, art, bilder, marke: marke) { fertig(m); zu() } } }.font(.j(17, .medium)).buttonStyle(.glassProminent).foregroundStyle(.black).disabled(bilder.isEmpty || name.count < 2 || lager.prueft)
            Hinweis("Bleibt auf diesem iPhone. Kontrollschilder mache ich unkenntlich, Bilder mit Menschen nehme ich nicht. Logos male ich nie nach, ich setze das Original ein.")
        }.padding(24) }.onChange(of: wahl) { _, W in Task { var L: [UIImage] = []; for w in W { if let d = try? await w.loadTransferable(type: Data.self), let u = UIImage(data: d) { L.append(u) } }; bilder = L } }
    }
}
