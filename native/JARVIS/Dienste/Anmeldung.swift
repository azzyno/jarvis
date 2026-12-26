import AuthenticationServices
import CryptoKit
import LocalAuthentication
import UIKit

/// Anmeldung mit deinem bestehenden Passkey. iOS zeigt dafür sein eigenes Anmeldefenster, Face ID bestätigt.
/// Die Sitzung kommt verschlüsselt zurück: Die App erzeugt dafür jedes Mal ein neues Schlüsselpaar, nur sie kann öffnen.
/// Ohne bezahltes Entwicklerkonto erlaubt Apple keine Passkeys direkt in der App (Associated Domains), darum dieser Weg.
@MainActor final class Anmeldung: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var laeuft: ASWebAuthenticationSession?
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { (UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first?.windows.first) ?? ASPresentationAnchor() }
    static func b64(_ d: Data) -> String { d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") }
    static func roh(_ s: String) -> Data? { var t = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/"); while t.count % 4 != 0 { t += "=" }; return Data(base64Encoded: t) }
    /// Öffnet, was die Anmeldeseite für genau diesen Schlüssel verpackt hat
    static func oeffne(_ u: URL, _ mein: P256.KeyAgreement.PrivateKey, probe: String) throws -> String {
        let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems ?? [], w = { (n: String) in q.first { $0.name == n }?.value ?? "" }
        guard w("probe") == probe, let k = roh(w("k")), let n = roh(w("n")), let d = roh(w("d")), d.count > 16 else { throw Fehler.server("Die Anmeldung passt nicht zu dieser App.") }
        let g = try mein.sharedSecretFromKeyAgreement(with: P256.KeyAgreement.PublicKey(x963Representation: k)), s = g.hkdfDerivedSymmetricKey(using: SHA256.self, salt: Data(probe.utf8), sharedInfo: Data("jarvis-app-sitzung".utf8), outputByteCount: 32)
        let klar = try AES.GCM.open(AES.GCM.SealedBox(nonce: AES.GCM.Nonce(data: n), ciphertext: d.dropLast(16), tag: d.suffix(16)), using: s); return String(decoding: klar, as: UTF8.self)
    }
    func anmelden() async throws {
        let mein = P256.KeyAgreement.PrivateKey(), probe = Self.b64(Data((0..<18).map { _ in UInt8.random(in: 0...255) }))
        var c = URLComponents(string: "https://azzyno.github.io/jarvis/infinity/app.html")!; c.queryItems = [.init(name: "k", value: Self.b64(mein.publicKey.x963Representation)), .init(name: "probe", value: probe)]
        let u: URL = try await withCheckedThrowingContinuation { w in
            let s = ASWebAuthenticationSession(url: c.url!, callback: .customScheme("jarvis-anmeldung")) { u, e in if let u { w.resume(returning: u) } else { w.resume(throwing: (e as? ASWebAuthenticationSessionError)?.code == .canceledLogin ? CancellationError() : Fehler.server("Die Anmeldung hat nicht geklappt.")) } }
            s.presentationContextProvider = self; laeuft = s; if !s.start() { w.resume(throwing: Fehler.server("Das Anmeldefenster öffnet sich nicht.")) }
        }
        laeuft = nil; let s = try Self.oeffne(u, mein, probe: probe); guard s.count > 20 else { throw Fehler.server("Der Server hat keine Sitzung geliefert.") }; Schluesselbund.setze("sitzung", s)
    }
}

/// Sperre der App: Persönliches erscheint erst nach Face ID, und nach fünf Minuten Abwesenheit wieder.
@MainActor enum Gesichtssperre {
    static func moeglich() -> Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) }
    static func oeffne() async -> Bool { let c = LAContext(); guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { return true }; return (try? await c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Damit nur du deine Daten siehst.")) ?? false }
}
