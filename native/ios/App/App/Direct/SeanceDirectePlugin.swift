import ActivityKit
import Capacitor
import Foundation

/// Le pont avec js/direct.js : la page décrit la séance, l'iPhone la montre.
@objc(SeanceDirectePlugin)
class SeanceDirectePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SeanceDirectePlugin"
    let jsName = "SeanceDirecte"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "montrer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "arreter", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "actions", returnType: CAPPluginReturnPromise)
    ]
    /// La dernière séance montrée. Si la personne a écarté l'affichage, il ne revient pas pour cette séance-là.
    private let cleMontree = "carat.seanceMontree"
    private var derniere: Task<Void, Never>?

    override func load() {
        NotificationCenter.default.addObserver(forName: SeanceDirecte.nouvelleAction, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("action", data: [:])
        }
    }

    /// Une demande à la fois, dans l'ordre : deux changements rapprochés ne peuvent pas se croiser.
    private func enchainer(_ call: CAPPluginCall, _ tache: @escaping () async -> Void) {
        let avant = derniere
        derniere = Task {
            await avant?.value
            await tache()
            call.resolve()
        }
    }

    @objc func montrer(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let exercice = call.getString("exercice"), let debut = date(call, "debut") else {
            call.reject("Séance incomplète")
            return
        }
        let etat = SeanceAttributes.ContentState(
            exercice: exercice,
            detail: call.getString("detail") ?? "",
            debut: debut,
            ecoule: (call.getDouble("ecoule") ?? 0) / 1000,
            enPause: call.getBool("enPause") ?? false,
            reposDebut: date(call, "reposDebut"),
            reposFin: date(call, "reposFin"),
            couleur: call.getString("couleur") ?? "#ffffff"
        )
        let seance = SeanceAttributes(seance: call.getString("seance") ?? "Séance")
        let contenu = ActivityContent(state: etat, staleDate: etat.enPause ? nil : etat.reposFin)
        enchainer(call) { [cleMontree] in
            let memoire = UserDefaults.standard
            let enCours = Activity<SeanceAttributes>.activities.filter { $0.activityState == .active || $0.activityState == .stale }
            if memoire.string(forKey: cleMontree) == id {
                await enCours.first?.update(contenu)
                return
            }
            for ancienne in enCours { await ancienne.end(nil, dismissalPolicy: .immediate) }
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
            do {
                _ = try Activity.request(attributes: seance, content: contenu, pushType: nil)
                memoire.set(id, forKey: cleMontree)
                CAPLog.print("Séance en direct affichée")
            } catch {
                CAPLog.print("Séance en direct refusée : \(error)")          // app en arrière-plan : on réessaie au prochain changement
            }
        }
    }

    @objc func arreter(_ call: CAPPluginCall) {
        enchainer(call) { [cleMontree] in
            for activite in Activity<SeanceAttributes>.activities { await activite.end(nil, dismissalPolicy: .immediate) }
            UserDefaults.standard.removeObject(forKey: cleMontree)
        }
    }

    @objc func actions(_ call: CAPPluginCall) {
        call.resolve(["actions": SeanceDirecte.lire()])
    }

    private func date(_ call: CAPPluginCall, _ cle: String) -> Date? {
        call.getDouble(cle).map { Date(timeIntervalSince1970: $0 / 1000) }
    }
}
