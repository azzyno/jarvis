import MapKit
import MediaPlayer
import SwiftUI

/// Fahrmodus: gross, ruhig, wenig. Strecke und Verkehr kommen von Apple Karten, die Zielführung mit Ansagen übernimmt Apple Karten selbst.
@MainActor @Observable final class Fahrt {
    static let eins = Fahrt()
    var ziel: Standort? { didSet { strecke = nil; if ziel != nil { Task { await rechne() } } } }
    private(set) var strecke: MKRoute?
    private(set) var parken: [MKMapItem] = []
    private(set) var sucht = false
    private(set) var fehler = ""
    private(set) var briefing = ""
    private(set) var unterwegs: [Wert] = []
    var ankunft: Date? { strecke.map { Date(timeIntervalSinceNow: $0.expectedTravelTime) } }
    func suche(_ t: String) async { sucht = true; defer { sucht = false }; let r = MKLocalSearch.Request(); r.naturalLanguageQuery = t; if let e = try? await MKLocalSearch(request: r).start(), let m = e.mapItems.first { let k = m.location.coordinate; ziel = Standort(name: m.name ?? t, lat: k.latitude, lon: k.longitude) } else { fehler = "Dieses Ziel finde ich nicht." } }
    func rechne() async { guard let ziel else { return }; sucht = true; fehler = ""; parken = []; defer { sucht = false }; let r = MKDirections.Request(); r.source = .forCurrentLocation(); r.destination = Self.punkt(ziel); r.transportType = .automobile; r.departureDate = Date(); do { strecke = try await MKDirections(request: r).calculate().routes.first } catch { fehler = "Ich kann die Strecke gerade nicht berechnen. Ist der Standort erlaubt?" }
        let p = MKLocalSearch.Request(); p.naturalLanguageQuery = "Parkhaus"; p.region = .init(center: .init(latitude: ziel.lat, longitude: ziel.lon), latitudinalMeters: 1600, longitudinalMeters: 1600); parken = Array(((try? await MKLocalSearch(request: p).start())?.mapItems ?? []).prefix(3)) }
    static func punkt(_ s: Standort) -> MKMapItem { let m = MKMapItem(location: CLLocation(latitude: s.lat, longitude: s.lon), address: nil); m.name = s.name; return m }
    func losfahren(_ m: MKMapItem? = nil) { if m == nil, let ziel, let ankunft { Fahrtanzeige.start(ziel: ziel.name, ankunft: ankunft, parken: parken.first?.name) }; (m ?? ziel.map(Self.punkt))?.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDriving]) }
    func lies(_ k: Kern) async { if let r = try? await k.denke("Ich fahre los", still: true) { briefing = r.text; if ziel == nil, let c = k.karten.first(where: { $0.art == "route" })?.d, let lat = c["b"].lat.n, let lon = c["b"].lon.n { ziel = Standort(name: c.nach.s, lat: lat, lon: lon) }; k.leere() } }
}
struct FahrAnsicht: View {
    @Environment(Kern.self) private var kern; @Environment(\.dismiss) private var zu; @State private var f = Fahrt.eins; @State private var kamera: MapCameraPosition = .userLocation(followsHeading: true, fallback: .automatic); @State private var wohin = ""; @State private var spielt = false
    var body: some View { ZStack(alignment: .bottom) {
        Map(position: $kamera) { UserAnnotation(); if let s = f.strecke { MapPolyline(s.polyline).stroke(Color.glut, style: StrokeStyle(lineWidth: 8, lineCap: .round, lineJoin: .round)) }; if let z = f.ziel { Marker(z.name, coordinate: .init(latitude: z.lat, longitude: z.lon)).tint(Color.glut) } }.mapStyle(.standard(elevation: .realistic, emphasis: .muted, showsTraffic: true)).mapControlVisibility(.hidden).ignoresSafeArea()
        LinearGradient(stops: [.init(color: .clear, location: 0.3), .init(color: .black.opacity(0.92), location: 0.66)], startPoint: .top, endPoint: .bottom).ignoresSafeArea().allowsHitTesting(false)
        VStack(alignment: .leading, spacing: 18) {
            if let s = f.strecke, let a = f.ankunft, let z = f.ziel { HStack(alignment: .firstTextBaseline, spacing: 12) { Text(Lesart.uhr(a)).font(.j(76, .thin)).contentTransition(.numericText()); VStack(alignment: .leading) { Text("\(Int(s.expectedTravelTime / 60)) Minuten").font(.j(22)); Text(z.name).font(.j(17)).foregroundStyle(Color.leise).lineLimit(1) } }.accessibilityElement(children: .combine) } else { Text(f.sucht ? "Ich rechne …" : f.briefing.isEmpty ? "Wohin, Boss?" : f.briefing).font(.j(f.briefing.count > 120 ? 22 : 30)).lineSpacing(5) }
            if !f.fehler.isEmpty { Text(f.fehler).font(.j(16)).foregroundStyle(.orange) }
            HStack(spacing: 12) { if f.ziel == nil { TextField("Ziel", text: $wohin).font(.j(22)).padding(.horizontal, 22).frame(height: 66).glassEffect(.regular, in: .capsule).submitLabel(.go).onSubmit { Task { await f.suche(wohin) } }.accessibilityIdentifier("ziel") } else { gross("Losfahren", "location.fill", haupt: true) { f.losfahren() }; gross("Neues Ziel", "xmark") { f.ziel = nil; wohin = ""; Fahrtanzeige.ende() } } }
            if let p = f.parken.first { Button { f.losfahren(p) } label: { Label("Parken: \(p.name ?? "Parkhaus")", systemImage: "parkingsign").font(.j(20)).lineLimit(1).frame(maxWidth: .infinity, minHeight: 56, alignment: .leading).contentShape(.rect) } }
            HStack(spacing: 12) { gross(kern.charon.an ? "Ich höre" : "Sprechen", "waveform", haupt: kern.charon.an) { if kern.charon.an { kern.charon.stopp() } else { Task { await kern.charon.start() } } }; gross("Musik", spielt ? "pause.fill" : "play.fill") { musik() }; gross("Weiter", "forward.fill") { MPMusicPlayerController.systemMusicPlayer.skipToNextItem() } }
        }.padding(.horizontal, 22).padding(.bottom, 10).foregroundStyle(.white)
        VStack { HStack { Spacer(); Button { zu() } label: { Image(systemName: "xmark").font(.system(size: 20)).frame(width: 60, height: 60) }.glassEffect(.regular.interactive(), in: .circle).accessibilityLabel("Fahrmodus beenden").accessibilityIdentifier("schliessen") }; Spacer() }.padding(18).foregroundStyle(.white)
    }.background(.black).interactiveDismissDisabled().task { UIApplication.shared.isIdleTimerDisabled = true; kern.wo.erlaube(); if f.ziel == nil, kern.angemeldet { await f.lies(kern); if !f.briefing.isEmpty { await kern.sprich(f.briefing, privat: true) } } }.onDisappear { UIApplication.shared.isIdleTimerDisabled = false }.onChange(of: f.strecke) { _, s in if let s { withAnimation(.smooth(duration: 1.2)) { kamera = .rect(s.polyline.boundingMapRect.insetBy(dx: -s.polyline.boundingMapRect.width * 0.25, dy: -s.polyline.boundingMapRect.height * 0.6)) } } } }
    private func gross(_ t: String, _ b: String, haupt: Bool = false, tu: @escaping () -> Void) -> some View { Button { Haptik.beginn(); tu() } label: { VStack(spacing: 5) { Image(systemName: b).font(.system(size: 24)); Text(t).font(.j(15, .regular)).lineLimit(1).minimumScaleFactor(0.8) }.frame(maxWidth: .infinity, minHeight: 78) }.glassEffect(haupt ? .regular.tint(.glut.opacity(0.35)).interactive() : .regular.interactive(), in: .rect(cornerRadius: 24)) }
    private func musik() { let m = MPMusicPlayerController.systemMusicPlayer; if m.playbackState == .playing { m.pause(); spielt = false } else { m.play(); spielt = true } }
}
