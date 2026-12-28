import AppIntents

/// Les deux boutons du repos. Un LiveActivityIntent s'exécute dans l'app, sans l'ouvrir à l'écran.
@available(iOS 17.0, *)
struct RallongerRepos: LiveActivityIntent {
    static var title: LocalizedStringResource = "Quinze secondes de repos en plus"
    static var isDiscoverable: Bool { false }

    func perform() async throws -> some IntentResult {
        SeanceDirecte.noter("plus15")
        await SeanceDirecte.rallonger(15)
        return .result()
    }
}

@available(iOS 17.0, *)
struct PasserRepos: LiveActivityIntent {
    static var title: LocalizedStringResource = "Passer le repos"
    static var isDiscoverable: Bool { false }

    func perform() async throws -> some IntentResult {
        SeanceDirecte.noter("passer")
        await SeanceDirecte.passer()
        return .result()
    }
}
