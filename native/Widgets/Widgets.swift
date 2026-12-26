import ActivityKit
import SwiftUI
import WidgetKit

struct Eintrag: TimelineEntry { let date: Date; let punkt: Ablage.Punkt? }
struct Quelle: TimelineProvider {
    func placeholder(in c: Context) -> Eintrag { .init(date: .now, punkt: nil) }
    func getSnapshot(in c: Context, completion: @escaping (Eintrag) -> Void) { completion(.init(date: .now, punkt: c.isPreview ? .init(titel: "Reifen wechseln", wann: .now.addingTimeInterval(5400)) : Ablage.lies())) }
    func getTimeline(in c: Context, completion: @escaping (Timeline<Eintrag>) -> Void) { let p = Ablage.lies(); completion(.init(entries: [.init(date: .now, punkt: p)], policy: p?.wann.map { $0 > .now ? .after($0.addingTimeInterval(60)) : .never } ?? .never)) }
}
struct Zeichen: View { var body: some View { GeometryReader { g in let b = g.size.width / 13; HStack(spacing: b) { ForEach(Array([0.26, 0.5, 0.8, 1, 0.74, 0.46, 0.24].enumerated()), id: \.offset) { _, h in Capsule().frame(width: b, height: max(b, g.size.height * h)) } }.frame(maxWidth: .infinity, maxHeight: .infinity) }.widgetAccentable().accessibilityHidden(true) } }
private let glut = Color(red: 1, green: 0.90, blue: 0.76)
struct Ansicht: View {
    let e: Eintrag; @Environment(\.widgetFamily) private var f
    var body: some View { Group { switch f {
        case .accessoryCircular: ZStack { AccessoryWidgetBackground(); Zeichen().frame(width: 30, height: 20) }
        case .accessoryInline: Label { Text(e.punkt.map { p in (p.wann.map { $0.formatted(date: .omitted, time: .shortened) + " " } ?? "") + p.titel } ?? "JARVIS") } icon: { Image(systemName: "waveform") }.privacySensitive()
        case .accessoryRectangular: VStack(alignment: .leading, spacing: 2) { if let p = e.punkt { if let w = p.wann { Text(w, style: .time).font(.headline).widgetAccentable() } else { Text("Offen").font(.headline).widgetAccentable() }; Text(p.titel).font(.subheadline).lineLimit(2) } else { Text("JARVIS").font(.headline).widgetAccentable(); Text("Nichts offen").font(.subheadline) } }.frame(maxWidth: .infinity, alignment: .leading).privacySensitive()
        default: VStack(alignment: .leading) { Zeichen().frame(width: 46, height: 26).foregroundStyle(glut); Spacer(); if let p = e.punkt { if let w = p.wann { Text(w, style: .time).font(.system(size: 30, weight: .light)).monospacedDigit() }; Text(p.titel).font(.system(size: 15)).foregroundStyle(.secondary).lineLimit(2) } else { Text("Nichts offen").font(.system(size: 20, weight: .light)) } }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).privacySensitive() } }.containerBackground(for: .widget) { Color.black }.widgetURL(URL(string: f == .accessoryCircular ? "jarvis://gespraech" : "jarvis://tag")) }
}
struct JarvisWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "jarvis", provider: Quelle()) { Ansicht(e: $0).environment(\.colorScheme, .dark) }.configurationDisplayName("JARVIS").description("Dein nächster Punkt. Rund auf dem Sperrbildschirm startet ein Tipp das Gespräch.").supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular, .accessoryInline]) } }
/// Gespräch in der Dynamic Island und auf dem Sperrbildschirm
struct GespraechLive: Widget { var body: some WidgetConfiguration { ActivityConfiguration(for: GespraechAttribute.self) { c in HStack(spacing: 16) { Zeichen().frame(width: 44, height: 24).foregroundStyle(glut); Text(c.state.lage).font(.title3.weight(.light)); Spacer(); Text(c.attributes.beginn, style: .timer).monospacedDigit().foregroundStyle(.secondary).frame(width: 64, alignment: .trailing) }.padding(18).activityBackgroundTint(.black).activitySystemActionForegroundColor(glut) } dynamicIsland: { c in DynamicIsland { DynamicIslandExpandedRegion(.leading) { Zeichen().frame(width: 40, height: 24).foregroundStyle(glut).padding(.leading, 6) }; DynamicIslandExpandedRegion(.trailing) { Text(c.attributes.beginn, style: .timer).monospacedDigit().frame(width: 58, alignment: .trailing).foregroundStyle(.secondary) }; DynamicIslandExpandedRegion(.bottom) { Text(c.state.lage).font(.title2.weight(.light)).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 6) } } compactLeading: { Zeichen().frame(width: 24, height: 14).foregroundStyle(glut) } compactTrailing: { Text(c.state.lage).font(.caption2) } minimal: { Zeichen().frame(width: 20, height: 12).foregroundStyle(glut) }.widgetURL(URL(string: "jarvis://gespraech")) } } }
@main struct Alle: WidgetBundle { var body: some Widget { JarvisWidget(); GespraechLive() } }
