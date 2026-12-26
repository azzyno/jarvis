import CryptoKit
import XCTest
@testable import JARVIS

@MainActor final class KernTests: XCTestCase {
    func testWertLiestAuchFehlendes() { let w = Wert.lies(Data(#"{"a":{"b":[1,"zwei",true,null]},"n":2.5}"#.utf8))!; XCTAssertEqual(w["a"]["b"][0].n, 1); XCTAssertEqual(w["a"]["b"][1].s, "zwei"); XCTAssertTrue(w["a"]["b"][2].b); XCTAssertFalse(w.x.y.z.da); XCTAssertEqual(w.n, nil); XCTAssertEqual(w["n"].n, 2.5) }
    func testSchleuseLaesstNurSpracheHinaus() { var s = Schleuse(); let d = Data([1, 2]); for _ in 0..<40 { XCTAssertEqual(s.schritt(0.001, d, spricht: false), .nichts) }; XCTAssertEqual(s.schritt(0.05, d, spricht: false), .nichts); guard case .raus(let r) = s.schritt(0.05, d, spricht: false) else { return XCTFail("nicht geöffnet") }; XCTAssertGreaterThan(r.count, 3, "Vorlauf fehlt"); var ende = false; for _ in 0..<30 { if case .ende = s.schritt(0.001, d, spricht: false) { ende = true } }; XCTAssertTrue(ende) }
    func testSchleuseHaeltEchoZurueck() { var s = Schleuse(); for _ in 0..<60 { XCTAssertEqual(s.schritt(0.015, Data([1]), spricht: true), .nichts) } }
    func testVertraulichesBleibtHier() { XCTAssertTrue(Vertraulich.ist("Es bleiben 2100 Franken.", werkzeuge: ["finanzen"])); XCTAssertTrue(Vertraulich.ist("Der Umsatz von Onlyhair steigt.")); XCTAssertTrue(Vertraulich.ist("Du hast morgen einen Termin.")); XCTAssertFalse(Vertraulich.ist("In Bern sind es drei Grad.", frage: "Wie ist das Wetter?", werkzeuge: ["wetter"])); XCTAssertFalse(Vertraulich.ist("Der Mars hat zwei Monde.")) }
    func testAnmeldungOeffnetNurMitDemEigenenSchluessel() throws {
        let app = P256.KeyAgreement.PrivateKey(), seite = P256.KeyAgreement.PrivateKey(), probe = "abc-DEF_123", s = try seite.sharedSecretFromKeyAgreement(with: app.publicKey).hkdfDerivedSymmetricKey(using: SHA256.self, salt: Data(probe.utf8), sharedInfo: Data("jarvis-app-sitzung".utf8), outputByteCount: 32), z = try AES.GCM.seal(Data("sitzung-für-den-test".utf8), using: s)
        func adresse(_ p: String) -> URL { var c = URLComponents(string: "jarvis-anmeldung://fertig")!; c.queryItems = [.init(name: "probe", value: p), .init(name: "k", value: Anmeldung.b64(seite.publicKey.x963Representation)), .init(name: "n", value: Anmeldung.b64(Data(z.nonce))), .init(name: "d", value: Anmeldung.b64(z.ciphertext + z.tag))]; return c.url! }
        XCTAssertEqual(try Anmeldung.oeffne(adresse(probe), app, probe: probe), "sitzung-für-den-test"); XCTAssertThrowsError(try Anmeldung.oeffne(adresse("andere"), app, probe: probe)); XCTAssertThrowsError(try Anmeldung.oeffne(adresse(probe), P256.KeyAgreement.PrivateKey(), probe: probe))
    }
    /// Dieselbe Verpackung, wie sie die Anmeldeseite im Browser erzeugt (WebCrypto), mit festen Testwerten
    func testBlickFolgtDemSatz() { XCTAssertEqual(Blick.aus("Zeig mir den Saturn"), .himmel("Saturn")); XCTAssertEqual(Blick.aus("Bring mich zurück zur Erde"), .erde); XCTAssertNil(Blick.aus("Wie geht es dir?")); XCTAssertNil(Blick.aus("Was kostet ein Marsriegel?")) }
    func testAbgleichUebernimmtUndSichert() async throws {
        let f = URL.temporaryDirectory.appending(path: "t-\(UUID().uuidString).json"), k = URLSessionConfiguration.ephemeral; k.protocolClasses = [Probenetz.self]; let s = Server(sitzung: { "probe" }, netz: URLSession(configuration: k)), kern = Kern(server: s, speicher: Speicher(datei: f)); try await kern.abgleich()
        XCTAssertEqual(kern.merksaetze.map(\.id), ["f1"]); XCTAssertEqual(kern.offen.map(\.id), ["a1"]); kern.hake(kern.offen[0]); XCTAssertTrue(kern.offen.isEmpty); XCTAssertEqual(Kern(server: s, speicher: Speicher(datei: f)).merksaetze.count, 1, "nach einem Neustart weg")
    }
    func testDenkenZeigtKarteUndText() async throws { let f = URL.temporaryDirectory.appending(path: "t-\(UUID().uuidString).json"), k = URLSessionConfiguration.ephemeral; k.protocolClasses = [Probenetz.self]; let kern = Kern(server: Server(sitzung: { nil }, netz: URLSession(configuration: k)), speicher: Speicher(datei: f)); let r = try await kern.denke("Wie ist das Wetter?"); XCTAssertEqual(kern.karten.map(\.art), ["wetter"]); XCTAssertTrue(r.text.contains("Drei Grad")); XCTAssertFalse(r.privat); let g = try await kern.denke("Zeig mir meine Finanzen"); XCTAssertTrue(g.privat) }
    func testOhneAnmeldungKeinPrivaterAufruf() async { do { _ = try await Server(sitzung: { nil }).tu("plan"); XCTFail("durfte nicht") } catch { XCTAssertEqual(error as? Fehler, .nichtAngemeldet) } }
}
