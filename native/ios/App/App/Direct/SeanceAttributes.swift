import ActivityKit
import Foundation

/// Ce que l'écran verrouillé et la Dynamic Island savent de la séance. Partagé par l'app et son extension.
struct SeanceAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var exercice: String
        var detail: String
        /// Départ du chrono de séance, pauses déduites.
        var debut: Date
        /// Secondes de séance, affichées telles quelles pendant une pause.
        var ecoule: Double
        var enPause: Bool
        var reposDebut: Date?
        var reposFin: Date?
        /// Couleur du thème choisie pour un fond noir, « #rrggbb ».
        var couleur: String
    }

    var seance: String
}
