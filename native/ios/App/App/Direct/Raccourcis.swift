import AppIntents

/// « Dis Siri, commence ma séance avec Ciselé », l'app Raccourcis et la recherche de l'iPhone.
struct CommencerSeance: AppIntent {
    static var title: LocalizedStringResource = "Commencer ma séance"
    static var description = IntentDescription("Ouvre Ciselé et lance la prochaine séance de ton programme.")
    static var openAppWhenRun: Bool = true

    @MainActor
    func perform() async throws -> some IntentResult {
        SeanceDirecte.noter("seance")
        return .result()
    }
}

struct RaccourcisCarat: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: CommencerSeance(),
            phrases: [
                "Commence ma séance avec \(.applicationName)",
                "Commencer ma séance avec \(.applicationName)",
                "Lance ma séance \(.applicationName)",
                "Je m'entraîne avec \(.applicationName)"
            ],
            shortTitle: "Commencer ma séance",
            systemImageName: "figure.strengthtraining.traditional"
        )
    }
}
