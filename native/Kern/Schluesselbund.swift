import Foundation
import Security

/// Die Sitzung liegt nur im Schlüsselbund dieses Geräts: nicht im Code, nicht in Sicherungen, nicht in der iCloud.
enum Schluesselbund {
    private static func basis(_ n: String) -> [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "ch.jarvis.infinity", kSecAttrAccount as String: n] }
    @discardableResult static func setze(_ n: String, _ wert: String?) -> Bool {
        SecItemDelete(basis(n) as CFDictionary); guard let wert, !wert.isEmpty else { return true }
        var q = basis(n); q[kSecValueData as String] = Data(wert.utf8); q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
    static func lies(_ n: String) -> String? {
        var q = basis(n); q[kSecReturnData as String] = true; var r: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }; return String(data: d, encoding: .utf8)
    }
}
