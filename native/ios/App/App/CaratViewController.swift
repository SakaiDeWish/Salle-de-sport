import ActivityKit
import AuthenticationServices
import AVFoundation
import Capacitor
import UIKit

/// L'écran de l'app. Un plugin écrit dans l'app se déclare ici, à la main.
class CaratViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SeanceDirectePlugin())
        bridge?.registerPluginInstance(ConnexionPlugin())
        bridge?.registerPluginInstance(SonPlugin())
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
            await self?.pagePrete()
            await self?.jouer("ESSAI", script)
            guard #available(iOS 17.0, *) else { return }
            await Self.attendre(2)
            let avant = Self.finSurIphone()
            _ = try? await RallongerRepos().perform()
            await self?.comparer("+15 s", attendu: avant + 15)
            _ = try? await PasserRepos().perform()
            await self?.comparer("Passer", attendu: 0)
            await self?.jouer("REPOS", "lancerRepos(0, live.exercises[0], -1, 180, Date.now(), 'Essai'); 'relancé'")
        }
    }

    private static func attendre(_ secondes: Double) async {
        try? await Task.sleep(nanoseconds: UInt64(secondes * 1_000_000_000))
    }

    /// La page est prête quand elle sait décrire une séance (60 secondes au plus : le Mac de vérification peut être lent).
    @MainActor
    private func pagePrete() async {
        for _ in 0..<60 {
            await Self.attendre(1)
            let reponse = try? await webView?.evaluateJavaScript("document.readyState === 'complete' && typeof Direct === 'object' ? 'oui' : 'non'")
            if reponse as? String == "oui" { break }
        }
        await Self.attendre(3)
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

    /// La fin du repos affichée par l'iPhone, en secondes ; 0 sans repos, -1 sans séance affichée.
    private static func finSurIphone() -> Int {
        guard let seance = Activity<SeanceAttributes>.activities.first else { return -1 }
        guard let fin = seance.content.state.reposFin else { return 0 }
        return Int(fin.timeIntervalSince1970.rounded())
    }

    /// Après un geste, l'iPhone et la page doivent tous les deux arriver à la valeur attendue (15 secondes au plus).
    @MainActor
    private func comparer(_ geste: String, attendu: Int) async {
        var iphone = -1
        var page = -1
        for _ in 0..<15 {
            await Self.attendre(1)
            iphone = Self.finSurIphone()
            let reponse = try? await webView?.evaluateJavaScript("String(Math.round((Direct.etat().reposFin || 0) / 1000))")
            page = Int(reponse as? String ?? "") ?? -1
            if abs(iphone - attendu) <= 1, abs(page - attendu) <= 1 { break }
        }
        let accord = abs(iphone - attendu) <= 1 && abs(page - attendu) <= 1
        print("GESTE \(geste) : attendu \(attendu), iPhone \(iphone), page \(page), \(accord ? "ACCORD" : "DIFFÉRENT")")
    }
    #endif
}

/// Le pont avec js/compte.js : « Continuer avec Apple », et la page de Google dans la fenêtre sûre de l'iPhone.
@objc(ConnexionPlugin)
class ConnexionPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding, ASWebAuthenticationPresentationContextProviding {
    let identifier = "ConnexionPlugin"
    let jsName = "Connexion"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "apple", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "web", returnType: CAPPluginReturnPromise)
    ]
    private var enCours: CAPPluginCall?
    private var session: ASWebAuthenticationSession?

    @objc func apple(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let demande = ASAuthorizationAppleIDProvider().createRequest()
            demande.requestedScopes = [.email]
            demande.nonce = call.getString("nonce")
            self.enCours = call
            let controleur = ASAuthorizationController(authorizationRequests: [demande])
            controleur.delegate = self
            controleur.presentationContextProvider = self
            controleur.performRequests()
        }
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        let identite = authorization.credential as? ASAuthorizationAppleIDCredential
        if let donnees = identite?.identityToken, let jeton = String(data: donnees, encoding: .utf8) {
            // Le code sert à la suppression du compte : le serveur s'en sert pour retirer l'accès chez Apple.
            let code = identite?.authorizationCode.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            enCours?.resolve(["jeton": jeton, "code": code])
        } else {
            enCours?.reject("Apple n'a rien rendu", "refus")
        }
        enCours = nil
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let annule = (error as? ASAuthorizationError)?.code == .canceled
        enCours?.reject(error.localizedDescription, annule ? "annule" : "refus")
        enCours = nil
    }

    @objc func web(_ call: CAPPluginCall) {
        guard let adresse = call.getString("url"), let url = URL(string: adresse), let schema = call.getString("schema") else {
            call.reject("Adresse manquante", "refus")
            return
        }
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: schema) { retour, erreur in
                if let retour = retour {
                    call.resolve(["url": retour.absoluteString])
                } else {
                    let annule = (erreur as? ASWebAuthenticationSessionError)?.code == .canceledLogin
                    call.reject(erreur?.localizedDescription ?? "Aucun retour", annule ? "annule" : "refus")
                }
                self.session = nil
            }
            session.presentationContextProvider = self
            self.session = session
            if !session.start() { call.reject("La page ne s'ouvre pas", "refus") }
        }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}

/// Le bip et la voix du repos joués par l'iPhone lui-même : entendus en mode silencieux, la musique baisse sans se couper.
@objc(SonPlugin)
public class SonPlugin: CAPPlugin, CAPBridgedPlugin, AVAudioPlayerDelegate {
    public let identifier = "SonPlugin"
    public let jsName = "Son"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "jouer", returnType: CAPPluginReturnPromise)]
    private var lecteurs: [AVAudioPlayer] = []
    private var relache: DispatchWorkItem?

    @objc func jouer(_ call: CAPPluginCall) {
        guard let nom = call.getString("nom"), ["bip", "1", "2", "3"].contains(nom),
              let url = Bundle.main.url(forResource: nom, withExtension: "wav", subdirectory: "public/sons")
        else { return call.reject("son inconnu") }
        let volume = call.getFloat("volume") ?? 1
        DispatchQueue.main.async {
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.playback, options: [.mixWithOthers, .duckOthers])
                try session.setActive(true)
                let lecteur = try AVAudioPlayer(contentsOf: url)
                lecteur.volume = volume
                lecteur.delegate = self
                self.relache?.cancel()
                self.lecteurs.append(lecteur)
                lecteur.play()
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    /// La musique remonte 1,5 s après le dernier son : entre deux chiffres du décompte, elle reste basse.
    public func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        lecteurs.removeAll { $0 === player }
        guard lecteurs.isEmpty else { return }
        let travail = DispatchWorkItem { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        relache = travail
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5, execute: travail)
    }
}
