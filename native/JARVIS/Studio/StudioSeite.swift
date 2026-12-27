import PhotosUI
import SwiftUI

/// Ein Bild beschreiben oder ein eigenes Foto nehmen, Titel dazu, fertig als Cover, Story oder für den Bildschirm im Salon.
struct StudioSeite: View {
    @State private var maler = Maler(); @State private var lager = BildLager.eins; @State private var wunsch = ""; @State private var titel = ""; @State private var zeile = ""; @State private var format = Maler.Format.quadrat; @State private var wahl: PhotosPickerItem?; @State private var datei: URL?; @FocusState private var schreibt: Bool
    var body: some View {
        if let b = maler.bild { Werk(bild: b, titel: titel, zeile: zeile, format: format).frame(maxWidth: .infinity).aspectRatio(format.seiten, contentMode: .fit).frame(maxHeight: 460).frame(maxWidth: .infinity).padding(.top, 10).accessibilityLabel("Entwurf") } else { Text("Beschreib mir ein Bild.").font(.j(34)).padding(.top, 14).padding(.bottom, 6) }
        if maler.malt { VStack(alignment: .leading, spacing: 10) { ProgressView(value: maler.anteil).tint(.glut); Text(maler.schritt).font(.j(16)).foregroundStyle(Color.leise).contentTransition(.opacity) }.padding(.vertical, 18) }
        TextField("Nebel über der Aare, Morgenlicht, ruhig", text: $wunsch, axis: .vertical).font(.j(21)).lineLimit(1...4).focused($schreibt).padding(.vertical, 16).accessibilityIdentifier("bild-wunsch"); Strich()
        Picker("Format", selection: $format) { ForEach(Maler.Format.allCases) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented).padding(.vertical, 14)
        HStack(spacing: 22) { if BildLager.geraet == nil, lager.stand == .bereit { Button(maler.bild == nil ? "Malen" : "Neu malen") { schreibt = false; Task { await maler.male(wunsch, format) } }.buttonStyle(.glassProminent).foregroundStyle(.black).disabled(wunsch.count < 4 || maler.malt) }; PhotosPicker("Eigenes Foto", selection: $wahl, matching: .images).foregroundStyle(Color.glut).frame(minHeight: 44).accessibilityIdentifier("eigenes-foto") }.font(.j(17, .medium))
        if let f = maler.fehler { Hinweis(f) }; modell
        if maler.bild != nil { TextField("Titel", text: $titel).font(.j(21)).padding(.top, 26).padding(.bottom, 12); Strich(); TextField("Zeile darunter", text: $zeile).font(.j(17)).padding(.vertical, 12); Strich(); if let datei { ShareLink(item: datei) { Label("Sichern oder teilen", systemImage: "square.and.arrow.up").font(.j(17, .medium)) }.buttonStyle(.glassProminent).foregroundStyle(.black).padding(.vertical, 18) }; Hinweis("Gemalte Bilder entstehen in \(format.masse.0) mal \(format.masse.1) Punkten und werden hochgerechnet. Für Netz und Bildschirm reicht das, für grossen Druck nicht.") }
        Color.clear.frame(height: 1).onChange(of: wahl) { _, w in Task { if let d = try? await w?.loadTransferable(type: Data.self), let u = UIImage(data: d) { maler.bild = u } } }.task(id: "\(titel)|\(zeile)|\(format.rawValue)|\(maler.bild?.hashValue ?? 0)") { try? await Task.sleep(for: .milliseconds(500)); guard !Task.isCancelled else { return }; datei = maler.bild.flatMap { Werk.sichere($0, titel, zeile, format) } }
    }
    @ViewBuilder private var modell: some View {
        if let g = BildLager.geraet { Hinweis(g) } else { switch lager.stand {
        case .bereit: Button("Bildmodell vom iPhone löschen") { lager.loesche() }.font(.j(15)).foregroundStyle(Color.leise).frame(minHeight: 44)
        case .laedt(let p): VStack(alignment: .leading, spacing: 10) { ProgressView(value: p).tint(.glut); HStack { Text("Lade das Bildmodell, \(Int(p * 100)) Prozent. Lass JARVIS offen.").font(.j(15)).foregroundStyle(Color.leise); Spacer(); Button("Anhalten") { lager.stopp() }.font(.j(15)).foregroundStyle(Color.glut) } }.padding(.vertical, 14)
        case .fehlt, .fehler: if case .fehler(let t) = lager.stand { Hinweis(t) }; Hinweis("Zum Malen braucht dein iPhone einmal das Bildmodell: 3,9 Gigabyte, nur im WLAN. Danach malt es ohne Netz, und deine Beschreibungen bleiben auf dem Gerät."); Button("Bildmodell laden") { lager.lade() }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)) } }
    }
}

/// Das fertige Werk. Schrift sitzt ruhig unten, ein Verlauf hält sie lesbar.
struct Werk: View {
    let bild: UIImage; let titel, zeile: String; let format: Maler.Format
    var body: some View { GeometryReader { g in let e = min(g.size.width, g.size.height); ZStack(alignment: .bottomLeading) { Image(uiImage: bild).resizable().interpolation(.high).scaledToFill().frame(width: g.size.width, height: g.size.height).clipped(); if !titel.isEmpty || !zeile.isEmpty { LinearGradient(colors: [.clear, .black.opacity(0.72)], startPoint: .init(x: 0.5, y: 0.45), endPoint: .bottom); VStack(alignment: .leading, spacing: e * 0.012) { Text(titel).font(.custom("Geologica", fixedSize: e * 0.112).weight(.light)).lineLimit(3).minimumScaleFactor(0.45); if !zeile.isEmpty { Text(zeile).font(.custom("Geologica", fixedSize: e * 0.044)).opacity(0.86).lineLimit(2) } }.foregroundStyle(.white).padding(e * 0.075) } } } }
    @MainActor static func sichere(_ b: UIImage, _ t: String, _ z: String, _ f: Maler.Format) -> URL? { let r = ImageRenderer(content: Werk(bild: b, titel: t, zeile: z, format: f).frame(width: f.flaeche.width, height: f.flaeche.height)); r.scale = 3; guard let d = r.uiImage?.pngData() else { return nil }; let n = t.components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: "-"), u = URL.temporaryDirectory.appending(path: "\(n.isEmpty ? "JARVIS-Bild" : n)-\(f.rawValue).png"); do { try d.write(to: u); return u } catch { return nil } }
}
