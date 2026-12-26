import Foundation

/// Was gehört niemandem ausser dem Boss? Solche Antworten spricht das Gerät selbst, sie gehen nie an die Stimme von Google. Im Zweifel: vertraulich.
enum Vertraulich {
    static let werkzeuge: Set<String> = ["mails", "mail_lesen", "mail_entwurf", "projekte", "projekt_aendern", "kalender", "gedaechtnis_suchen", "umsatz_eintragen", "finanz_eintragen", "finanzen", "fahrzeuge", "fahrzeug_eintragen", "fahrt", "auftrag_anlegen", "auftrag_stoppen", "auftraege", "agentenbericht", "ziel_setzen", "vertiefen", "vorhaben_starten", "vorhaben_stand", "merken", "aufgabe_notieren", "marke_festhalten"]
    private static func passt(_ m: String, _ t: String) -> Bool { t.range(of: m, options: [.regularExpression, .caseInsensitive]) != nil }
    private static let firma = #"\b(?:onlyhair|nexora|xw[iî]n\s+ser[iî]no|shoppyland|salonkee)\b"#
    private static let geld = #"\b(?:lohn|gehalt|miete|mietzins|hypothek\w*|konto\w*|iban|depot\w*|vermögen|schulden|kredit\w*|umsatz\w*|umsätze\w*|fixkosten|einnahmen|ausgaben|rechnung(?:en)?|offerte\w*|steuer(?:n|erklärung)?|budget|prämie\w*|police\w*|vertrag\w*|verträge\w*|mahnung\w*)\b"#
    private static let eigen = #"\b(?:mein\w*|dein\w*|unser\w*|du|dir|dich|ich|mir|mich|boss)\b"#
    private static let person = #"\b(?:e-?mails?|postfach|termin(?:e|en|s)?|kalender|arzt\w*|diagnose\w*|passwort\w*|dokument\w*|mitarbeiter\w*|kund(?:e|en|in|innen)|geburtstag\w*|gemerkt|notiert|erinner\w*)\b"#
    static func ist(_ text: String, frage: String = "", werkzeuge W: [String] = [], erinnert: Bool = false) -> Bool {
        if erinnert || W.contains(where: werkzeuge.contains) { return true }; let alles = text + " " + frage
        return passt(firma, alles) || passt(geld, alles) && passt(eigen, alles) || passt(person, text) && passt(eigen, text)
    }
}
