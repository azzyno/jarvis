# JARVIS für iPhone und Apple Watch

Quellcode der nativen Apps (SwiftUI). Dieser Zweig enthält nur, was der Bau braucht: keine Serverteile, keine Zugangsdaten, keine persönlichen Daten.

Bauen: `cd native && xcodegen && open JARVIS.xcodeproj`. Der Ablauf `Apple-Apps` baut und prüft im Simulator auf einem kostenlosen Mac von GitHub.

Ein erfolgreicher Bau ist noch keine installierte App. Zum Installieren muss das Paket mit einer Apple-ID unterschrieben werden.
