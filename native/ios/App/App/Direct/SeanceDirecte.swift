import ActivityKit
import Foundation
import UserNotifications

/// Les gestes faits hors de la page : boutons de l'écran verrouillé, raccourcis de l'icône, Siri.
/// La page peut dormir à ce moment-là. L'affichage et la notification changent donc ici, et un mot est laissé
/// à la page (js/direct.js), qui le lit à son réveil et met la séance à jour.
enum SeanceDirecte {
    static let nouvelleAction = Notification.Name("carat.nouvelleAction")
    /// Le même numéro que dans js/natif.js (ID_REPOS).
    private static let notification = "4201"
    private static let cle = "carat.actions"

    static func noter(_ type: String) {
        var actions = UserDefaults.standard.array(forKey: cle) as? [[String: Any]] ?? []
        actions.append(["type": type, "quand": Date().timeIntervalSince1970 * 1000])
        UserDefaults.standard.set(actions, forKey: cle)
        NotificationCenter.default.post(name: nouvelleAction, object: nil)
    }

    /// Rend les actions en attente, une seule fois.
    static func lire() -> [[String: Any]] {
        let actions = UserDefaults.standard.array(forKey: cle) as? [[String: Any]] ?? []
        UserDefaults.standard.removeObject(forKey: cle)
        return actions
    }

    /// Plus de repos. Déjà dépassé, il repart de maintenant : la même règle que `ajouteRepos` dans js/workout.js.
    static func rallonger(_ secondes: Double) async {
        for activite in Activity<SeanceAttributes>.activities {
            var etat = activite.content.state
            guard let fin = etat.reposFin else { continue }
            let nouvelle = max(fin, Date()).addingTimeInterval(secondes)
            etat.reposFin = nouvelle
            await activite.update(ActivityContent(state: etat, staleDate: nouvelle))
            await decalerNotification(nouvelle)
        }
    }

    static func passer() async {
        for activite in Activity<SeanceAttributes>.activities {
            var etat = activite.content.state
            etat.reposDebut = nil
            etat.reposFin = nil
            await activite.update(ActivityContent(state: etat, staleDate: nil))
        }
        let centre = UNUserNotificationCenter.current()
        centre.removePendingNotificationRequests(withIdentifiers: [notification])
        centre.removeDeliveredNotifications(withIdentifiers: [notification])
    }

    /// La notification de reprise suit la nouvelle fin. Si la personne n'en veut pas, il n'y en a aucune à décaler.
    private static func decalerNotification(_ fin: Date) async {
        let centre = UNUserNotificationCenter.current()
        var contenu = await centre.pendingNotificationRequests().first { $0.identifier == notification }?.content
        if contenu == nil {
            contenu = await centre.deliveredNotifications().first { $0.request.identifier == notification }?.request.content
        }
        guard let contenu else { return }
        centre.removeDeliveredNotifications(withIdentifiers: [notification])
        let quand = UNTimeIntervalNotificationTrigger(timeInterval: max(1, fin.timeIntervalSinceNow), repeats: false)
        try? await centre.add(UNNotificationRequest(identifier: notification, content: contenu, trigger: quand))
    }
}
