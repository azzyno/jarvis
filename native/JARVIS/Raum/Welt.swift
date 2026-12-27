import MapKit
import SceneKit
import SwiftUI

/// Die Welt um das Gespräch: echte Erde und echte Städte aus Apple Karten, fotorealistisch und in 3D. Dazu Planeten aus Aufnahmen der NASA.
struct Welt: View {
    let blick: Blick
    @State private var kamera: MapCameraPosition = .camera(Welt.erde); @State private var himmel: String?; @State private var dreh: Task<Void, Never>?
    /// Berge brauchen Abstand, Städte Nähe
    static func nah(_ o: Standort) -> Double { ["Matterhorn": 11_000, "Kapadokien": 5200][o.name] ?? 1500 }
    static let erde = MapCamera(centerCoordinate: .init(latitude: 34, longitude: 14), distance: 26_000_000)
    @Environment(\.accessibilityReduceMotion) private var ruhig
    var body: some View {
        ZStack {
            Color.black
            Map(position: $kamera, interactionModes: [.pan, .zoom, .rotate, .pitch]) {}
                .mapStyle(.imagery(elevation: .realistic)).mapControlVisibility(.hidden).opacity(himmel == nil ? 1 : 0)
            if let himmel { Himmel(name: himmel).transition(.opacity) }
        }
        .ignoresSafeArea().onChange(of: blick, initial: true) { _, z in Task { await reise(z) } }
    }
    /// Von oben hinunter, wie ein Anflug: erst hoch und quer, dann hinab und schräg
    private func reise(_ z: Blick) async {
        dreh?.cancel()
        switch z {
        case .erde:
            if himmel != nil, !ruhig { kamera = .camera(.init(centerCoordinate: .init(latitude: 20, longitude: 14), distance: 120_000_000)); withAnimation(.easeInOut(duration: 0.6)) { himmel = nil }; try? await Task.sleep(for: .seconds(0.4)); guard blick == z else { return }; withAnimation(.easeOut(duration: 2.4)) { kamera = .camera(Self.erde) } } else { withAnimation(.smooth(duration: 1.4)) { himmel = nil; kamera = .camera(Self.erde) } }; drehe()
        case .himmel(let n):
            /* Erst weg von der Erde, dann taucht der Planet als Punkt auf und kommt näher */
            if himmel == nil, !ruhig { withAnimation(.easeIn(duration: 1.3)) { kamera = .camera(.init(centerCoordinate: .init(latitude: 20, longitude: 14), distance: 120_000_000)) }; try? await Task.sleep(for: .seconds(1.15)); guard blick == z else { return } }
            withAnimation(.easeInOut(duration: 0.5)) { himmel = n }
        case .ort(let o):
            let k = CLLocationCoordinate2D(latitude: o.lat, longitude: o.lon); if himmel != nil { withAnimation(.smooth(duration: 1)) { himmel = nil } }
            if ruhig { kamera = .camera(.init(centerCoordinate: k, distance: Self.nah(o), heading: 20, pitch: 62)); return }
            withAnimation(.easeInOut(duration: 2.2)) { kamera = .camera(.init(centerCoordinate: k, distance: 5_000_000)) }; try? await Task.sleep(for: .seconds(2.1)); guard blick == z else { return }
            withAnimation(.easeInOut(duration: 4.2)) { kamera = .camera(.init(centerCoordinate: k, distance: Self.nah(o), heading: 24, pitch: 66)) }; try? await Task.sleep(for: .seconds(4.6)); guard blick == z else { return }; kreise(k, Self.nah(o))
        }
    }
    /// Die Erde dreht sich langsam, aber nur anderthalb Minuten: danach ruht das Bild und der Akku
    private func drehe() { guard !ruhig else { return }; dreh = Task { try? await Task.sleep(for: .seconds(1.6)); guard !Task.isCancelled else { return }; withAnimation(.linear(duration: 90)) { kamera = .camera(.init(centerCoordinate: .init(latitude: 30, longitude: 2), distance: 24_000_000)) } } }
    private func kreise(_ k: CLLocationCoordinate2D, _ d: Double) { dreh = Task { withAnimation(.linear(duration: 60)) { kamera = .camera(.init(centerCoordinate: k, distance: d * 0.88, heading: 118, pitch: 68)) } } }
}

/// Auf der Strasse: echte Aufnahmen von Apple («Umsehen»), nicht nachgebaut. Wo Apple nichts hat, gibt es die Taste nicht.
struct AufDieStrasse: View {
    let ort: Standort; @State private var szene: MKLookAroundScene?; @State private var offen = false
    static func suche(_ o: Standort) async -> MKLookAroundScene? { let r = MKLookAroundSceneRequest(coordinate: .init(latitude: o.lat, longitude: o.lon)); return try? await r.scene }
    /* Ein leerer Behälter führt .task nie aus, darum immer eine unsichtbare Fläche */ var body: some View { ZStack(alignment: .leading) { Color.clear.frame(width: 1, height: 1); if szene != nil { Button { Haptik.beginn(); offen = true } label: { Label("Auf die Strasse", systemImage: "figure.walk").font(.j(16, .medium)).padding(.horizontal, 18).frame(height: 46) }.glassEffect(.regular.interactive(), in: .capsule).accessibilityIdentifier("strasse") } }.task(id: ort) { szene = nil; szene = await Self.suche(ort) }.lookAroundViewer(isPresented: $offen, scene: $szene) }
}

/// Ein Himmelskörper aus echten Aufnahmen, mit Sonnenlicht von der Seite
struct Himmel: UIViewRepresentable {
    let name: String
    static let bilder = ["Mond": "moon", "Mars": "mars", "Jupiter": "jupiter", "Saturn": "saturn", "Merkur": "mercury", "Venus": "venus", "Neptun": "neptune", "Ganymed": "ganymede", "Kallisto": "callisto", "Europa": "europa"]
    /// Umdrehungen je Minute, übertrieben, damit man sie sieht. Verhältnisse ungefähr echt, Venus dreht rückwärts.
    static let luft: [String: String] = ["Mars": "0.95, 0.55, 0.34", "Venus": "1.0, 0.86, 0.58", "Neptun": "0.36, 0.60, 1.0", "Jupiter": "0.80, 0.68, 0.55", "Saturn": "0.85, 0.74, 0.52"]
    static let tempo: [String: Double] = ["Jupiter": 1.0, "Saturn": 0.93, "Neptun": 0.6, "Mars": 0.4, "Venus": -0.05, "Mond": 0.08, "Merkur": 0.06]
    func makeCoordinator() -> Halt { Halt() }
    final class Halt { var name = "", lauf: Task<Void, Never>? }
    func makeUIView(context: Context) -> SCNView { let v = SCNView(); v.backgroundColor = .black; v.antialiasingMode = .multisampling4X; v.allowsCameraControl = true; v.preferredFramesPerSecond = 60; baue(v, context.coordinator); return v }
    func updateUIView(_ v: SCNView, context: Context) { if context.coordinator.name != name { baue(v, context.coordinator) } }
    static func dismantleUIView(_ v: SCNView, coordinator: Halt) { coordinator.lauf?.cancel(); v.scene = nil }
    private func baue(_ v: SCNView, _ h: Halt) {
        h.name = name; h.lauf?.cancel(); let s = SCNScene(); s.background.contents = Self.sternhimmel; let k = SCNSphere(radius: 1); k.segmentCount = 160
        let m = SCNMaterial(); m.lightingModel = .physicallyBased; m.roughness.contents = 0.96; m.metalness.contents = 0.0; m.diffuse.contents = UIColor(white: 0.16, alpha: 1); m.diffuse.mipFilter = .linear; m.diffuse.maxAnisotropy = 8; k.materials = [m]
        /* Lufthülle: am Rand streut das Sonnenlicht. Ein kleiner Metal-Zusatz, nur auf der Tagseite. */
        if let f = Self.luft[name] { m.shaderModifiers = [.fragment: "float rand = 1.0 - max(0.0, dot(normalize(_surface.normal), normalize(_surface.view))); float tag = smoothstep(0.02, 0.35, dot(_output.color.rgb, float3(0.333))); _output.color.rgb += float3(\(f)) * pow(rand, 3.2) * tag * 0.55;"] }
        let p = SCNNode(geometry: k), achse = SCNNode(); achse.addChildNode(p); achse.eulerAngles.z = name == "Saturn" ? 0.42 : name == "Mars" ? 0.44 : 0.05; achse.eulerAngles.x = name == "Saturn" ? 0.24 : 0; s.rootNode.addChildNode(achse)
        if let t = Self.tempo[name] { p.runAction(.repeatForever(.rotateBy(x: 0, y: CGFloat(t) * 2 * .pi, z: 0, duration: 60))) }
        if name == "Saturn" { let r = SCNTube(innerRadius: 1.24, outerRadius: 2.27, height: 0.002); r.radialSegmentCount = 200; let q = SCNMaterial(); q.lightingModel = .constant; q.diffuse.contents = Self.ringe; q.isDoubleSided = true; q.blendMode = .alpha; let e = SCNPlane(width: 4.54, height: 4.54); e.materials = [q]; let n = SCNNode(geometry: e); n.eulerAngles.x = -.pi / 2; achse.addChildNode(n) }
        let l = SCNNode(); l.light = SCNLight(); l.light!.type = .directional; l.light!.intensity = 2400; l.light!.color = UIColor(red: 1, green: 0.97, blue: 0.92, alpha: 1); l.eulerAngles = SCNVector3(-0.25, -0.95, 0); s.rootNode.addChildNode(l)
        let c = SCNNode(); c.camera = SCNCamera(); c.camera!.fieldOfView = 34; c.camera!.wantsHDR = true; c.camera!.wantsExposureAdaptation = false; c.position = SCNVector3(0, 0.12, name == "Saturn" ? 7.4 : 4.9); s.rootNode.addChildNode(c); v.scene = s; v.pointOfView = c; v.isPlaying = true
        if !UIAccessibility.isReduceMotionEnabled { let ziel = c.position; c.position = SCNVector3(ziel.x + 9, ziel.y + 3, 95); let flug = SCNAction.move(to: ziel, duration: 3.4); flug.timingMode = .easeOut; flug.timingFunction = { t in 1 - pow(1 - t, 4) }; let schau = SCNLookAtConstraint(target: s.rootNode); schau.influenceFactor = 1; c.constraints = [schau]; c.runAction(flug) { c.constraints = nil; c.look(at: SCNVector3Zero) } }
        guard let b = Self.bilder[name] else { return }; h.lauf = Task { @MainActor in for g in ["1k", "4k"] { guard let i = await Bildlager.hole("\(b)-\(g).jpg"), !Task.isCancelled else { continue }; SCNTransaction.begin(); SCNTransaction.animationDuration = 0.8; m.diffuse.contents = i; SCNTransaction.commit() } }
    }
    static let ringe: UIImage = UIGraphicsImageRenderer(size: .init(width: 1400, height: 1400)).image { x in let c = x.cgContext, m = CGPoint(x: 700, y: 700); for r in stride(from: 382.0, to: 700, by: 1) { let u = (r - 382) / 318, luecke = (u > 0.66 && u < 0.72) || u > 0.985, a = u < 0.2 ? 0.18 + u * 0.8 : 0.72 + 0.16 * sin(u * 91) * cos(u * 37); c.setStrokeColor(UIColor(red: 0.86, green: 0.78, blue: 0.64, alpha: luecke ? 0.04 : a).cgColor); c.setLineWidth(1.3); c.strokeEllipse(in: .init(x: m.x - r, y: m.y - r, width: 2 * r, height: 2 * r)) } }
    /// Ruhiger Sternenhintergrund. Die Punkte sind gestreut, keine Sternkarte.
    static let sternhimmel: UIImage = UIGraphicsImageRenderer(size: .init(width: 1400, height: 2800), format: { let f = UIGraphicsImageRendererFormat(); f.scale = 1; f.opaque = true; return f }()).image { x in UIColor.black.setFill(); x.fill(.init(x: 0, y: 0, width: 1400, height: 2800)); var g = SystemRandomNumberGenerator(); for _ in 0..<2600 { let h = pow(Double.random(in: 0...1, using: &g), 7), r = 0.5 + h * 1.3; UIColor(red: 1, green: 0.94 + 0.06 * h, blue: 0.86 + 0.14 * h, alpha: 0.16 + 0.8 * h).setFill(); x.cgContext.fillEllipse(in: .init(x: .random(in: 0...1400, using: &g), y: .random(in: 0...2800, using: &g), width: r, height: r)) } }
}

/// Aufnahmen der Himmelskörper: einmal laden, danach aus dem Gerätespeicher
enum Bildlager {
    static let ort = URL(string: "https://azzyno.github.io/jarvis/infinity/assets/kosmos/")!
    static func hole(_ n: String) async -> UIImage? { let f = URL.cachesDirectory.appending(path: "kosmos-" + n); if let d = try? Data(contentsOf: f), let i = UIImage(data: d) { return i }; guard let (d, a) = try? await URLSession.shared.data(from: ort.appending(path: n)), (a as? HTTPURLResponse)?.statusCode == 200, let i = UIImage(data: d) else { return nil }; try? d.write(to: f); return await i.byPreparingForDisplay() ?? i }
}
