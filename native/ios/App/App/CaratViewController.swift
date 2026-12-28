import ActivityKit
import Capacitor
import UIKit

/// L'écran de l'app. Un plugin écrit dans l'app se déclare ici, à la main.
class CaratViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SeanceDirectePlugin())
        #if DEBUG
        essai()
        #endif
    }

    #if DEBUG
    /// Pour la vérification automatique (.github/workflows/iphone.yml) : joue une séance dans l'iPhone simulé, puis les deux
    /// boutons de l'écran verrouillé, et compare ce que montre l'iPhone à ce que sait la page. Absent de la version publiée.
    private func essai() {
        guard let script = ProcessInfo.processInfo.environment["CARAT_ESSAI"] else { return }
        Task { @MainActor [weak self] in
            await Self.attendre(8)
            await self?.jouer("ESSAI", script)
            guard #available(iOS 17.0, *) else { return }
            await Self.attendre(2)
            _ = try? await RallongerRepos().perform()
            await self?.comparer("+15 s")
            _ = try? await PasserRepos().perform()
            await self?.comparer("Passer")
            await self?.jouer("REPOS", "lancerRepos(0, live.exercises[0], -1, 90, Date.now(), 'Essai'); 'relancé'")
        }
    }

    private static func attendre(_ secondes: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(secondes * 1_000_000_000))
    }

    /// Le script doit rendre un texte.
    @MainActor
    private func jouer(_ nom: String, _ script: String) async {
        do {
            let retour = try await webView?.evaluateJavaScript(script)
            print("\(nom) \(retour as? String ?? "sans retour")")
        } catch {
            print("\(nom) ERREUR \(error)")
        }
    }

    @MainActor
    private func comparer(_ geste: String) async {
        await Self.attendre(1.5)
        let iphone = Activity<SeanceAttributes>.activities.first.map { Int(($0.content.state.reposFin?.timeIntervalSince1970 ?? 0).rounded()) } ?? -1
        let reponse = try? await webView?.evaluateJavaScript("String(Math.round((Direct.etat().reposFin || 0) / 1000))")
        let page = reponse as? String
        let ecart = abs(iphone - (page.flatMap { Int($0) } ?? -100))
        let verdict = ecart <= 1 ? "ACCORD" : "DIFFÉRENT"
        print("GESTE \(geste) : iPhone \(iphone), page \(page ?? "muette"), \(verdict)")
    }
    #endif
}
