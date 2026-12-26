import SwiftUI
import WidgetKit

/// Zifferblatt: ein Tipp öffnet das Gespräch. Zeigt bewusst keine persönlichen Daten.
struct E: TimelineEntry { let date = Date() }
struct Q: TimelineProvider { func placeholder(in c: Context) -> E { E() }; func getSnapshot(in c: Context, completion: @escaping (E) -> Void) { completion(E()) }; func getTimeline(in c: Context, completion: @escaping (Timeline<E>) -> Void) { completion(.init(entries: [E()], policy: .never)) } }
struct Z: View { var body: some View { ZStack { AccessoryWidgetBackground(); HStack(spacing: 2.4) { ForEach(Array([5.0, 10, 16, 20, 15, 9, 5].enumerated()), id: \.offset) { _, h in Capsule().frame(width: 2.4, height: h) } }.widgetAccentable() }.containerBackground(.clear, for: .widget).accessibilityLabel("JARVIS") } }
@main struct UhrWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "jarvis-uhr", provider: Q()) { _ in Z() }.configurationDisplayName("JARVIS").description("Gespräch beginnen").supportedFamilies([.accessoryCircular, .accessoryCorner]) } }
