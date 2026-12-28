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
    /// Pour la vérification automatique (.github/workflows/iphone.yml) : joue un script dans la page, dans l'iPhone simulé.
    /// Absent de la version publiée.
    private func essai() {
        guard let script = ProcessInfo.processInfo.environment["CARAT_ESSAI"] else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
            self?.webView?.evaluateJavaScript(script) { retour, erreur in
                print("ESSAI \(erreur.map { "ERREUR \($0)" } ?? String(describing: retour ?? "sans retour"))")
            }
        }
    }
    #endif
}
