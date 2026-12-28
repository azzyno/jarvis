import FoundationModels
import Foundation
@main struct P { static func main() async { let m = SystemLanguageModel.default; print("VERFUEGBAR", m.availability, "Deutsch", m.supportsLocale(Locale(identifier: "de_DE"))); do { let s = LanguageModelSession(instructions: "Die Ausgabe muss auf Deutsch sein. Nutze nur den Text."); let r = try await s.respond(to: "Text: Guten Tag, wir brauchen bis 12. Januar eine Offerte für eine Webseite mit fünf Seiten. Freundliche Grüsse, Muster AG\n\nFasse in zwei Sätzen zusammen."); print("ANTWORT", r.content) } catch { print("FEHLER", error) } } }
