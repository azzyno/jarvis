import Charts
import SwiftUI

/// Das Zuhause: die Welt, ein Gespräch, eine Leiste. Keine Kacheln.
struct Haus: View {
    @Environment(Kern.self) private var kern
    @State private var schreibt = false; @State private var text = ""; @State private var orte = false; @FocusState private var fokus: Bool
    var body: some View {
        @Bindable var kern = kern
        ZStack {
            Welt(blick: kern.blick)
            LinearGradient(stops: [.init(color: .black.opacity(0.62), location: 0), .init(color: .clear, location: 0.2), .init(color: .clear, location: 0.36), .init(color: .black.opacity(0.80), location: 0.80), .init(color: .black.opacity(0.88), location: 0.93), .init(color: .black.opacity(0.25), location: 0.97)], startPoint: .top, endPoint: .bottom).ignoresSafeArea().allowsHitTesting(false)
            VStack(alignment: .leading, spacing: 0) { Kopf(); if case .ort(let o) = kern.blick { AufDieStrasse(ort: o).foregroundStyle(.white).padding(.top, 14) }; Spacer(minLength: 0); Rede(); leiste }.padding(.horizontal, 24)
            if kern.gesperrt { Sperre().transition(.opacity) }
        }
        .sheet(item: $kern.seite) { s in Blatt(seite: s).environment(kern) }
        .sheet(isPresented: $orte) { Orte(offen: $orte).environment(kern).presentationDetents([.medium, .large]).presentationBackground(.ultraThinMaterial) }
        .sheet(item: $kern.freigabe) { f in FreigabeBlatt(f: f).environment(kern).presentationDetents([.medium]).presentationBackground(.ultraThinMaterial).interactiveDismissDisabled() }
        .sheet(item: $kern.entwurf) { e in EntwurfAnsicht(entwurf: e).environment(kern) }
        .onChange(of: kern.charon.lage) { _, l in Insel.setze(l) }
        .onOpenURL { u in if let r = Helfer.rueckmeldung(u) { kern.zeige(r) } else if u.host() == "gespraech" { Task { await kern.charon.start() } } else if let s = Kern.Seite.allCases.first(where: { u.host() == "\($0)" }) { kern.seite = s } }
        .task { if ProcessInfo.processInfo.arguments.contains("-probe") { return }; if kern.gesperrt { await kern.entsperre() } }
    }
    private var leiste: some View {
        VStack(spacing: 14) {
            if schreibt { HStack(alignment: .bottom, spacing: 12) { TextField("Frag mich etwas", text: $text, axis: .vertical).font(.j(19)).lineLimit(1...5).focused($fokus).submitLabel(.send).onSubmit(sende).accessibilityIdentifier("eingabe"); Button(action: sende) { Image(systemName: "arrow.up").font(.system(size: 18, weight: .semibold)).frame(width: 40, height: 40) }.buttonStyle(.glassProminent).buttonBorderShape(.circle).foregroundStyle(.black).disabled(text.isEmpty).accessibilityLabel("Senden") }.padding(.leading, 20).padding(6).glassEffect(.regular, in: .rect(cornerRadius: 27)).transition(.move(edge: .bottom).combined(with: .opacity)) }
            GlassEffectContainer(spacing: 18) { HStack {
                Button { withAnimation(.snappy) { schreibt.toggle() }; fokus = schreibt } label: { Image(systemName: schreibt ? "keyboard.chevron.compact.down" : "keyboard").font(.system(size: 19)).frame(width: 54, height: 54) }.glassEffect(.regular.interactive(), in: .circle).accessibilityLabel(schreibt ? "Tastatur schliessen" : "Schreiben").accessibilityIdentifier("schreiben")
                Spacer()
                Button { Haptik.beginn(); if Ohr.eins.hoert { Ohr.eins.stopp() } else if kern.charon.an { kern.charon.stopp() } else { kern.leere(); Task { await kern.charon.start() } } } label: { Welle(pegel: Ohr.eins.hoert ? Ohr.eins.pegel : kern.charon.pegel, lage: Ohr.eins.hoert ? .hoert : Ohr.eins.versteht ? .denkt : kern.denkt && !kern.charon.an ? .denkt : kern.charon.lage).frame(width: 66, height: 34).frame(width: 118, height: 66) }.glassEffect(kern.charon.an ? .regular.tint(.glut.opacity(0.22)).interactive() : .regular.interactive(), in: .capsule).simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in Task { await kern.sprichKurdisch() } }).accessibilityLabel(kern.charon.an ? "Gespräch beenden" : "Mit JARVIS sprechen").accessibilityAction(named: "Kurmancî sprechen") { Task { await kern.sprichKurdisch() } }.accessibilityIdentifier("sprechen")
                Spacer()
                Button { orte = true } label: { Image(systemName: "square.stack.3d.up").font(.system(size: 19)).frame(width: 54, height: 54) }.glassEffect(.regular.interactive(), in: .circle).accessibilityLabel("Orte").accessibilityIdentifier("orte")
            } }.foregroundStyle(.white)
        }.padding(.top, 22).padding(.bottom, 8)
            .gesture(DragGesture(minimumDistance: 24).onEnded { g in if g.translation.height < -40 { orte = true } else if g.translation.height > 40 { withAnimation(.smooth) { schreibt = false; fokus = false; kern.leere() } } })
    }
    private func sende() { let t = text; text = ""; fokus = false; withAnimation(.snappy) { schreibt = false }; Task { await kern.frage(t) } }
}

/// Oben: wo er ist und was als Nächstes kommt
struct Kopf: View {
    @Environment(Kern.self) private var kern
    var body: some View { HStack(alignment: .firstTextBaseline) { if kern.blick != .erde { Button { kern.reise(.erde) } label: { Label(kern.blick.name, systemImage: "chevron.left").font(.j(17, .regular)) }.accessibilityLabel("Zurück zur Erde") }; Spacer(); if kern.karten.isEmpty, kern.antwort.isEmpty, !kern.gesperrt, let a = kern.offen.first, let w = a.wann { Button { kern.seite = .tag } label: { VStack(alignment: .trailing, spacing: 2) { Text(Lesart.uhr(w)).font(.j(17, .regular)); Text(a.text).font(.j(13)).foregroundStyle(Color.leise).lineLimit(1) } } } }.foregroundStyle(.white).padding(.top, 8) }
}

/// Was gesagt wird, gross und ruhig, und was dazu gehört
struct Rede: View {
    @Environment(Kern.self) private var kern
    private var worte: String { let c = kern.charon; if c.an { return c.gesagt.isEmpty ? kern.antwort : c.gesagt }; return kern.antwort }
    private var gruss: String { let h = Calendar.current.component(.hour, from: .now); return (h < 5 ? "Noch wach" : h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend") + ", Boss." }
    private var lage: String? { let c = kern.charon; if let m = kern.meldung ?? c.fehler { return m }; if Ohr.eins.hoert { return "Ez guhdar dikim" }; if Ohr.eins.versteht { return "Ich verstehe gerade" }; if kern.denkt { return kern.tut.isEmpty ? "Einen Moment" : kern.tut }; switch c.lage { case .verbindet: return "Verbinde"; case .hoert: return c.gehoert.isEmpty ? "Ich höre" : c.gehoert; case .denkt: return "Einen Moment"; default: return nil } }
    var body: some View {
        ScrollView { VStack(alignment: .leading, spacing: 20) {
            if !kern.karten.isEmpty { ForEach(kern.karten) { KartenAnsicht(karte: $0) } }
            Text(worte.isEmpty && lage == nil ? gruss : worte).font(.j(worte.count > 150 ? 21 : 28)).lineSpacing(5).foregroundStyle(.white).contentTransition(.opacity).textSelection(.enabled).accessibilityIdentifier("antwort")
            if worte.isEmpty, lage == nil, kern.karten.isEmpty { ForEach(kern.wichtig) { j in Button { kern.seite = j.seite } label: { HStack(alignment: .firstTextBaseline, spacing: 12) { Text(j.titel).font(.j(19)).multilineTextAlignment(.leading); Spacer(minLength: 0); Text(j.text).font(.j(15)).foregroundStyle(Color.leise) }.contentShape(.rect) }.buttonStyle(.plain).accessibilityIdentifier("jetzt").transition(.opacity) } }
            if let lage { Text(lage).font(.j(16)).foregroundStyle(Color.leise).contentTransition(.opacity).accessibilityIdentifier("lage") }
        }.frame(maxWidth: .infinity, alignment: .leading).animation(.smooth(duration: 0.35), value: worte).animation(.smooth, value: kern.karten).animation(.smooth, value: kern.wichtig) }
            .defaultScrollAnchor(.bottom).scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize).frame(maxHeight: 520).fixedSize(horizontal: false, vertical: worte.count < 600 && kern.karten.isEmpty)
    }
}

/// Eine Antwort als Bild: Wetter, Tagesplan, Weg, Zahlen. Direkt auf der Welt, ohne Kasten.
struct KartenAnsicht: View {
    let karte: Karte
    var body: some View { switch karte.art {
        case "wetter": WetterBild(d: karte.d); case "tagesplan": PlanBild(d: karte.d); case "route": WegBild(d: karte.d); case "bild": ZahlenBild(d: karte.d)
        case "abfahrten": VStack(alignment: .leading, spacing: 8) { Text(karte.d.haltestelle.s).font(.j(17, .regular)); ForEach(Array(karte.d.abfahrten.l.prefix(6).enumerated()), id: \.offset) { _, a in HStack { Text(a.ab.s).monospacedDigit(); Text(a.linie.s).frame(width: 46, alignment: .leading); Text(a.nach.s).lineLimit(1); Spacer(); if let v = a.verspaetung.n, v > 0 { Text("+\(Int(v))").foregroundStyle(.orange) } }.font(.j(16)) } }
        default: EmptyView() } }
}
struct WetterBild: View {
    let d: Wert; struct P: Identifiable { let id: Int; let zeit: String; let t: Double; let r: Double }
    private var punkte: [P] { d.stunden.l.prefix(12).enumerated().compactMap { i, s in s.temp.n.map { P(id: i, zeit: s.zeit.s, t: $0, r: s.regen_prozent.n ?? 0) } } }
    var body: some View { VStack(alignment: .leading, spacing: 10) {
        HStack(alignment: .firstTextBaseline, spacing: 12) { Text(Lesart.grad(d.jetzt.temp.n)).font(.j(64, .thin)); VStack(alignment: .leading) { Text(d.ort.s).font(.j(17, .regular)); Text(d.jetzt.wetter.s).font(.j(15)).foregroundStyle(Color.leise) } }
        if punkte.count > 3 { Chart(punkte) { p in AreaMark(x: .value("Zeit", p.id), yStart: .value("a", (punkte.map(\.t).min() ?? 0) - 1), yEnd: .value("Grad", p.t)).foregroundStyle(.linearGradient(colors: [.glut.opacity(0.28), .clear], startPoint: .top, endPoint: .bottom)).interpolationMethod(.catmullRom); LineMark(x: .value("Zeit", p.id), y: .value("Grad", p.t)).foregroundStyle(Color.glut).lineStyle(.init(lineWidth: 2, lineCap: .round)).interpolationMethod(.catmullRom); if p.r >= 40 { PointMark(x: .value("Zeit", p.id), y: .value("Grad", p.t)).symbol { Image(systemName: "drop.fill").font(.system(size: 9)).foregroundStyle(.cyan) }.offset(y: -13) } }
            .chartXAxis { AxisMarks(values: .stride(by: 3)) { v in AxisValueLabel { if let i = v.as(Int.self), punkte.indices.contains(i) { Text(punkte[i].zeit).font(.j(12)).foregroundStyle(Color.leise) } } } }.chartYAxis { AxisMarks(position: .trailing, values: .automatic(desiredCount: 3)) { v in AxisValueLabel { if let g = v.as(Double.self) { Text("\(Int(g))°").font(.j(12)).foregroundStyle(Color.leise) } } } }.chartYScale(domain: .automatic(includesZero: false)).frame(height: 104).accessibilityLabel("Temperatur der nächsten Stunden") }
        HStack(spacing: 0) { ForEach(Array(d.tage.l.prefix(5).enumerated()), id: \.offset) { i, t in VStack(spacing: 3) { Text(i == 0 ? "Heute" : tag(t.datum.s)).foregroundStyle(Color.leise); Text(Lesart.grad(t.max.n)).fontWeight(.medium); Text(Lesart.grad(t.min.n)).foregroundStyle(Color.leise) }.font(.j(14)).frame(maxWidth: .infinity) } }
    }.foregroundStyle(.white) }
    private func tag(_ s: String) -> String { let f = DateFormatter(); f.locale = Lesart.ort; f.dateFormat = "yyyy-MM-dd"; guard let x = f.date(from: s) else { return "" }; f.dateFormat = "EE"; return f.string(from: x) }
}
struct PlanBild: View {
    let d: Wert
    var body: some View { VStack(alignment: .leading, spacing: 0) { ForEach(Array(d.ablauf.l.prefix(9).enumerated()), id: \.offset) { i, a in HStack(alignment: .top, spacing: 16) { Text(a.um.s).font(.j(16, .regular)).monospacedDigit().frame(width: 78, alignment: .leading).foregroundStyle(a.art.s == "los" || a.art.s == "termin" ? Color.glut : .white); VStack(alignment: .leading, spacing: 2) { Text(a.was.s).font(.j(17)); if a.zusatz.da { Text(a.zusatz.s).font(.j(13)).foregroundStyle(Color.leise) } }; Spacer(minLength: 0) }.padding(.vertical, 10); if i < min(8, d.ablauf.l.count - 1) { Rectangle().fill(Color.linie).frame(height: 0.5) } }; ForEach(Array(d.fehlt.l.prefix(2).enumerated()), id: \.offset) { _, f in Text(f.s).font(.j(13)).foregroundStyle(Color.leise).padding(.top, 8) } }.foregroundStyle(.white) }
}
struct WegBild: View {
    @Environment(Kern.self) private var kern; let d: Wert
    var body: some View { VStack(alignment: .leading, spacing: 10) { Text("\(d.von.s) nach \(d.nach.s)").font(.j(17, .regular)); if let m = d.auto.minuten.n { HStack(alignment: .firstTextBaseline, spacing: 10) { Text("\(Int(m))").font(.j(64, .thin)); Text("Minuten, \(d.auto.km.s) km").font(.j(16)); if let s = d.auto.stau_minuten.n, s > 0 { Text("\(Int(s)) im Stau").font(.j(16)).foregroundStyle(.orange) } } }; ForEach(Array(d.oev.l.prefix(3).enumerated()), id: \.offset) { _, v in Text("\(v.ab.s) bis \(v.an.s), Gleis \(v.gleis.da ? v.gleis.s : "offen")").font(.j(15)).foregroundStyle(Color.leise) }
        if let lat = d["b"].lat.n, let lon = d["b"].lon.n { Button("Losfahren") { Fahrt.eins.ziel = Standort(name: d.nach.s, lat: lat, lon: lon); kern.seite = .fahren }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)) } }.foregroundStyle(.white) }
}
struct ZahlenBild: View {
    let d: Wert; private var P: [Wert] { Array(d.punkte.l.prefix(9)) }; private var mitZahl: Bool { P.allSatisfy { $0.wert.n != nil } }
    var body: some View { VStack(alignment: .leading, spacing: 12) { Text(d.titel.s).font(.j(17, .regular)); let gross = P.compactMap { $0.wert.n.map(abs) }.max() ?? 1
        ForEach(Array(P.enumerated()), id: \.offset) { _, p in VStack(alignment: .leading, spacing: 5) { HStack(alignment: .firstTextBaseline) { Text(p.name.s).font(.j(16)).lineLimit(2); Spacer(); Text(mitZahl ? (d.einheit.s == "CHF" ? Lesart.chf(p.wert.n ?? 0) : p.wert.s + " " + d.einheit.s) : p.text.s).font(.j(16, .regular)).monospacedDigit().foregroundStyle(mitZahl ? .white : Color.leise) }; if mitZahl { GeometryReader { g in Capsule().fill((p.wert.n ?? 0) < 0 ? Color.orange : .glut).frame(width: max(3, g.size.width * abs(p.wert.n ?? 0) / max(gross, 1))) }.frame(height: 3) } } }
        if d.quelle.da { Text(d.quelle.s).font(.j(12)).foregroundStyle(Color.leise) } }.foregroundStyle(.white).privacySensitive() }
}
struct Sperre: View { @Environment(Kern.self) private var kern
    var body: some View { ZStack { Rectangle().fill(.black.opacity(0.72)).background(.ultraThinMaterial).ignoresSafeArea(); VStack(spacing: 26) { Welle(pegel: 0, lage: .aus).frame(width: 84, height: 44); Text("Nur für dich, Boss.").font(.j(24)); Button("Mit Face ID öffnen") { Task { await kern.entsperre() } }.buttonStyle(.glassProminent).foregroundStyle(.black).font(.j(17, .medium)).accessibilityIdentifier("entsperren") }.foregroundStyle(.white) } }
}
struct Orte: View { @Environment(Kern.self) private var kern; @Binding var offen: Bool
    private let ziele: [(String, Blick)] = [("Erde", .erde), ("Bern", .ort(.init(name: "Bern", lat: 46.9480, lon: 7.4515))), ("Zürich", .ort(.init(name: "Zürich", lat: 47.3701, lon: 8.5430))), ("Matterhorn", .ort(.init(name: "Matterhorn", lat: 45.9763, lon: 7.6586))), ("Amed", .ort(.init(name: "Amed", lat: 37.9105, lon: 40.2377))), ("Istanbul", .ort(.init(name: "Istanbul", lat: 41.0086, lon: 28.9802))), ("Mond", .himmel("Mond")), ("Mars", .himmel("Mars")), ("Jupiter", .himmel("Jupiter")), ("Saturn", .himmel("Saturn"))]
    var body: some View { ScrollView { VStack(alignment: .leading, spacing: 0) {
        ForEach(Kern.Seite.allCases) { s in Button { offen = false; Task { try? await Task.sleep(for: .milliseconds(350)); kern.seite = s } } label: { HStack { Text(s.rawValue).font(.j(24)); Spacer() }.contentShape(.rect).padding(.vertical, 12) }.accessibilityIdentifier("seite-\(s)"); Rectangle().fill(Color.linie).frame(height: 0.5) }
        Text("Reisen").font(.j(15)).foregroundStyle(Color.leise).padding(.top, 28).padding(.bottom, 10)
        FlowZeilen(ziele.map(\.0)) { n in offen = false; if let z = ziele.first(where: { $0.0 == n }) { kern.reise(z.1) } }
    }.padding(26).foregroundStyle(.white) } }
}
struct FlowZeilen: View { let L: [String]; let tu: (String) -> Void; init(_ l: [String], tu: @escaping (String) -> Void) { L = l; self.tu = tu }
    var body: some View { LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 10, alignment: .leading)], alignment: .leading, spacing: 4) { ForEach(L, id: \.self) { n in Button { tu(n) } label: { Text(n).font(.j(19)).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading).contentShape(.rect) }.accessibilityIdentifier("reise-\(n)") } } }
}
