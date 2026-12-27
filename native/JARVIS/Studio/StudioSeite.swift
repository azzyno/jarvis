import PhotosUI
import SwiftUI
import Vision

/// Die drei Marken bleiben getrennt: eigene Farben, eigene Haltung, eigene Ablage. Dieselben Werte wie im Studio des Browsers.
enum Marke: String, CaseIterable, Identifiable, Codable { case xwin = "Xwîn Serîno", onlyhair = "Onlyhair", nexora = "NEXORA", frei = "Ohne Marke"
    var id: String { rawValue }
    var schrift: Color { switch self { case .onlyhair: Color(red: 0.953, green: 0.922, blue: 0.882); case .xwin: Color(red: 0.957, green: 0.914, blue: 0.847); default: .white } }
    var grund: Color { switch self { case .onlyhair: Color(red: 0.082, green: 0.063, blue: 0.051); case .xwin: Color(red: 0.051, green: 0.035, blue: 0.027); case .nexora: Color(red: 0.063, green: 0.082, blue: 0.110); case .frei: .black } }
    var akzent: Color { switch self { case .onlyhair: Color(red: 0.816, green: 0.541, blue: 0.357); case .xwin: Color(red: 0.784, green: 0.196, blue: 0.122); case .nexora: Color(red: 0.110, green: 0.235, blue: 1); case .frei: .white } }
    var staerke: Font.Weight { switch self { case .xwin: .bold; case .nexora: .semibold; default: .light } }
    /// Bildsprache, die er nicht jedes Mal beschreiben muss. Englisch, weil das Modell so am besten versteht.
    var bildsprache: String { switch self { case .onlyhair: ", warm natural light, walnut and copper tones, editorial beauty photography, natural skin and hair texture"; case .nexora: ", clean architectural light, precise geometry, cool neutral tones, editorial product photography"; case .xwin: ", cinematic low light, deep shadows, one warm red accent, analog film grain, documentary mood"; case .frei: ", photorealistic, natural light, fine detail" } }
    var ordner: URL { URL.documentsDirectory.appending(path: "Studio").appending(path: String(describing: self)) }
}

/// Bild beschreiben oder Foto nehmen, nach Vorlage ändern, mit Titel fertigstellen, als ganze Kampagne ausgeben
struct StudioSeite: View {
    @State private var maler = Maler(); @State private var lager = BildLager.eins; @State private var wunsch = ""; @State private var titel = ""; @State private var zeile = ""; @State private var format = Maler.Format.quadrat; @State private var fein = false; @AppStorage("studio-marke") private var marke = Marke.xwin
    @State private var wahl: PhotosPickerItem?; @State private var vorlageWahl: PhotosPickerItem?; @State private var vorlage: UIImage?; @State private var dateien: [URL] = []; @State private var baut = false; @State private var mitte = CGPoint(x: 0.5, y: 0.5); @FocusState private var schreibt: Bool
    var body: some View {
        Reiter(L: Marke.allCases.map { ($0.rawValue, $0.rawValue) }, wahl: Binding(get: { marke.rawValue }, set: { marke = Marke(rawValue: $0) ?? .frei }))
        if let b = maler.bild { Werk(bild: b, titel: titel, zeile: zeile, format: format, marke: marke, mitte: mitte).frame(maxWidth: .infinity).aspectRatio(format.seiten, contentMode: .fit).frame(maxHeight: 460).frame(maxWidth: .infinity).padding(.top, 14).accessibilityLabel("Entwurf") } else { Text("Beschreib mir ein Bild.").font(.j(34)).padding(.top, 18).padding(.bottom, 6) }
        if maler.malt { VStack(alignment: .leading, spacing: 10) { ProgressView(value: maler.anteil).tint(.glut); Text(maler.schritt).font(.j(16)).foregroundStyle(Color.leise).contentTransition(.opacity) }.padding(.vertical, 18) }
        TextField(vorlage == nil ? "Nebel über der Aare, Morgenlicht, ruhig" : "Was soll sich gegenüber der Vorlage ändern?", text: $wunsch, axis: .vertical).font(.j(21)).lineLimit(1...4).focused($schreibt).padding(.vertical, 16).accessibilityIdentifier("bild-wunsch"); Strich()
        Picker("Format", selection: $format) { ForEach(Maler.Format.allCases) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented).padding(.vertical, 14)
        HStack(spacing: 18) { if malbar { Button(maler.bild == nil ? "Malen" : "Neu malen") { schreibt = false; let v = vorlage.map { [$0] } ?? []; Task { await maler.male(wunsch, format, fein: fein, vorlagen: v, stil: v.isEmpty ? marke.bildsprache : "") } }.buttonStyle(.glassProminent).foregroundStyle(.black).disabled(wunsch.count < 4 || maler.malt) }; PhotosPicker("Eigenes Foto", selection: $wahl, matching: .images).foregroundStyle(Color.glut).frame(minHeight: 44).accessibilityIdentifier("eigenes-foto") }.font(.j(17, .medium))
        if malbar { Toggle("Feiner malen, dauert länger", isOn: $fein).font(.j(16)).tint(.glut).padding(.top, 10); HStack(spacing: 16) { if let vorlage { Image(uiImage: vorlage).resizable().scaledToFill().frame(width: 54, height: 54).clipShape(.rect(cornerRadius: 10)); Button("Vorlage entfernen") { self.vorlage = nil }.foregroundStyle(Color.leise) } else { PhotosPicker("Vorlage wählen", selection: $vorlageWahl, matching: .images).foregroundStyle(Color.glut) }; if maler.bild != nil, vorlage == nil { Button("Dieses Bild ändern") { vorlage = maler.bild; wunsch = "" }.foregroundStyle(Color.glut) } }.font(.j(16)).frame(minHeight: 54); if vorlage == nil { Hinweis("Als Vorlage gehen Produkte, Räume, Landschaften. Bilder von Menschen verändere ich nicht.") } }
        if let f = maler.fehler { Hinweis(f) }; if let m = maler.messung ?? Maler.messungen.last { Hinweis(m.satz) }; modell
        if maler.bild != nil {
            TextField("Titel", text: $titel).font(.j(21)).padding(.top, 26).padding(.bottom, 12); Strich(); TextField("Zeile darunter", text: $zeile).font(.j(17)).padding(.vertical, 12); Strich()
            Button(baut ? "Ich richte alles her …" : "Kampagne in allen Formaten") { schreibt = false; baut = true; let b = maler.bild!; Task { dateien = await Kampagne.baue(b, titel: titel, zeile: zeile, marke: marke, mitte: mitte); baut = false; Haptik.fertig() } }.font(.j(17, .medium)).buttonStyle(.glassProminent).foregroundStyle(.black).disabled(baut).padding(.top, 18).accessibilityIdentifier("kampagne")
            if !dateien.isEmpty { ShareLink(items: dateien) { Label("\(dateien.count) Dateien sichern oder teilen", systemImage: "square.and.arrow.up").font(.j(17, .medium)) }.buttonStyle(.glass).padding(.vertical, 12); Hinweis("Cover 3000 mal 3000, Story 1080 mal 1920, Bildschirm 3840 mal 2160. Sie liegen in deinem Ordner für \(marke.rawValue).") }
            Hinweis("Gemalte Bilder werden dafür hochgerechnet. Für Netz und Bildschirm reicht das, für grossen Druck nimmst du besser ein eigenes Foto.") }
        Color.clear.frame(height: 1).onChange(of: wahl) { _, w in Task { if let u = await Self.bild(w) { maler.bild = u } } }.onChange(of: vorlageWahl) { _, w in Task { vorlage = await Self.bild(w) } }.onChange(of: "\(titel)\(zeile)\(marke.rawValue)") { _, _ in dateien = [] }.task(id: maler.bild?.hashValue ?? 0) { dateien = []; if let b = maler.bild { mitte = await Kampagne.blickpunkt(b) } }
    }
    private var malbar: Bool { BildLager.geraet == nil && lager.stand == .bereit }
    private static func bild(_ w: PhotosPickerItem?) async -> UIImage? { guard let d = try? await w?.loadTransferable(type: Data.self) else { return nil }; return UIImage(data: d) }
    @ViewBuilder private var modell: some View {
        if let g = BildLager.geraet { Hinweis(g) } else { switch lager.stand {
        case .bereit: Button("Bildmodell vom iPhone löschen") { lager.loesche() }.font(.j(15)).foregroundStyle(Color.leise).frame(minHeight: 44)
        case .laedt(let p): VStack(alignment: .leading, spacing: 10) { ProgressView(value: p).tint(.glut); HStack { Text("Lade das Bildmodell, \(Int(p * 100)) Prozent. Lass JARVIS offen.").font(.j(15)).foregroundStyle(Color.leise); Spacer(); Button("Anhalten") { lager.stopp() }.font(.j(15)).foregroundStyle(Color.glut) } }.padding(.vertical, 14)
        case .fehlt, .fehler: if case .fehler(let t) = lager.stand { Hinweis(t) }; Hinweis("Malen ist freiwillig. Dafür lädt dein iPhone einmal das Bildmodell: 4,1 Gigabyte, nur im WLAN. Danach malt es ohne Netz, und deine Beschreibungen bleiben auf dem Gerät. Eigene Fotos gestaltest du auch ohne."); Button("Bildmodell laden") { lager.lade() }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)) } }
    }
}

/// Das fertige Werk. Das Bild bleibt auf dem Wichtigen, die Schrift sitzt ruhig unten, ein Verlauf im Markenton hält sie lesbar.
struct Werk: View {
    let bild: UIImage; let titel, zeile: String; let format: Maler.Format; var marke = Marke.frei; var mitte = CGPoint(x: 0.5, y: 0.5)
    /// Verschiebung, damit der Blickpunkt im Ausschnitt bleibt und kein Rand entsteht. Rein, unit-getestet.
    static func versatz(bild b: CGSize, flaeche f: CGSize, mitte m: CGPoint) -> CGSize { let s = max(f.width / max(b.width, 1), f.height / max(b.height, 1)), g = CGSize(width: b.width * s, height: b.height * s); func v(_ g: CGFloat, _ f: CGFloat, _ m: CGFloat) -> CGFloat { let r = max(0, (g - f) / 2); return min(r, max(-r, (0.5 - m) * g)) }; return CGSize(width: v(g.width, f.width, m.x), height: v(g.height, f.height, m.y)) }
    var body: some View { GeometryReader { g in let e = min(g.size.width, g.size.height), v = Self.versatz(bild: bild.size, flaeche: g.size, mitte: mitte); ZStack(alignment: .bottomLeading) { Image(uiImage: bild).resizable().interpolation(.high).scaledToFill().frame(width: g.size.width, height: g.size.height).offset(v).clipped(); if !titel.isEmpty || !zeile.isEmpty { LinearGradient(colors: [marke.grund.opacity(0), marke.grund.opacity(0.82)], startPoint: .init(x: 0.5, y: 0.42), endPoint: .bottom); VStack(alignment: .leading, spacing: e * 0.016) { if marke != .frei { Rectangle().fill(marke.akzent).frame(width: e * 0.11, height: max(1, e * 0.006)) }; Text(titel).font(.custom("Geologica", fixedSize: e * 0.112).weight(marke.staerke)).lineLimit(3).minimumScaleFactor(0.45); if !zeile.isEmpty { Text(zeile).font(.custom("Geologica", fixedSize: e * 0.044)).opacity(0.88).lineLimit(2) } }.foregroundStyle(marke.schrift).padding(e * 0.075) } }.frame(width: g.size.width, height: g.size.height).clipped() } }
}
enum Kampagne {
    /// Punkte und Faktor je Ausgabe
    static let ausgaben: [(Maler.Format, CGSize, CGFloat, String)] = [(.quadrat, .init(width: 1000, height: 1000), 3, "Cover"), (.hoch, .init(width: 540, height: 960), 2, "Story"), (.quer, .init(width: 1280, height: 720), 3, "Bildschirm")]
    @MainActor static func baue(_ b: UIImage, titel: String, zeile: String, marke: Marke, mitte: CGPoint, ordner: URL? = nil) async -> [URL] { let ziel = ordner ?? marke.ordner; try? FileManager.default.createDirectory(at: ziel, withIntermediateDirectories: true); let n = titel.folding(options: .diacriticInsensitive, locale: nil).filter { $0.isLetter || $0.isNumber || $0 == " " }.prefix(40).trimmingCharacters(in: .whitespaces); var L: [URL] = []
        for (f, g, k, art) in ausgaben { let r = ImageRenderer(content: Werk(bild: b, titel: titel, zeile: zeile, format: f, marke: marke, mitte: mitte).frame(width: g.width, height: g.height)); r.scale = k; r.isOpaque = true; await Task.yield(); if let d = r.uiImage?.jpegData(compressionQuality: 0.94) { let u = ziel.appending(path: "\(n.isEmpty ? "Entwurf" : String(n)) \(art).jpg"); if (try? d.write(to: u, options: .completeFileProtection)) != nil { L.append(u) } } }; return L }
    /// Wohin schaut man zuerst? Gesichter vor allem anderen, sonst Apples Aufmerksamkeitskarte.
    static func blickpunkt(_ b: UIImage) async -> CGPoint { await Task.detached { guard let c = b.cgImage else { return CGPoint(x: 0.5, y: 0.5) }; let g = VNDetectFaceRectanglesRequest(), a = VNGenerateAttentionBasedSaliencyImageRequest(); try? VNImageRequestHandler(cgImage: c).perform([g, a]); let F = g.results ?? []; let r = F.isEmpty ? (a.results?.first?.salientObjects?.first?.boundingBox) : F.dropFirst().reduce(F[0].boundingBox) { $0.union($1.boundingBox) }; return r.map { CGPoint(x: $0.midX, y: 1 - $0.midY) } ?? CGPoint(x: 0.5, y: 0.5) }.value }
}
