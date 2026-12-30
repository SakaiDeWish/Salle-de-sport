import ActivityKit
import SwiftUI
import WidgetKit

@main
struct CaratWidgetBundle: WidgetBundle {
    var body: some Widget { SeanceWidget() }
}

/// La séance sur l'écran verrouillé et dans la Dynamic Island. Les chronos avancent seuls, sans réveiller l'app.
struct SeanceWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SeanceAttributes.self) { contexte in
            EcranVerrouille(seance: contexte.attributes.seance, etat: contexte.state, moment: Moment(contexte.state, perime: contexte.isStale))
                .activityBackgroundTint(Color(red: 0.027, green: 0.035, blue: 0.035).opacity(0.9))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { contexte in
            let etat = contexte.state
            let moment = Moment(etat, perime: contexte.isStale)
            let couleur = Color(hexa: etat.couleur)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Pierre(couleur: couleur).frame(width: 30, height: 30).padding(.leading, 6).padding(.top, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Compteur(etat: etat, moment: moment)
                        .font(.system(size: 30, weight: .semibold, design: .rounded))
                        .foregroundStyle(moment.enRepos ? couleur : .white)
                        .frame(maxWidth: 110, alignment: .trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 10) {
                        Exercice(etat: etat, lignes: 1)
                        if case .repos(let duree) = moment { BarreRepos(duree: duree, couleur: couleur) }
                        if moment.enRepos { Boutons(couleur: couleur) }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 6)
                }
            } compactLeading: {
                Pierre(couleur: couleur).frame(width: 20, height: 20).padding(.leading, 2)
            } compactTrailing: {
                Compteur(etat: etat, moment: moment)
                    .font(.system(size: 15, weight: .semibold, design: .rounded))
                    .foregroundStyle(moment.enRepos ? couleur : .white)
                    .frame(maxWidth: moment.enRepos ? 38 : 54, alignment: .trailing)
            } minimal: {
                if case .repos(let duree) = moment {
                    ProgressView(timerInterval: duree, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                        .progressViewStyle(.circular)
                        .tint(couleur)
                } else {
                    Pierre(couleur: couleur).frame(width: 18, height: 18)
                }
            }
            .keylineTint(couleur)
        }
    }
}

/// Où en est la séance. Une seule lecture de l'état, la même partout.
enum Moment {
    case serie
    case repos(ClosedRange<Date>)
    case reposFini
    case pause

    init(_ etat: SeanceAttributes.ContentState, perime: Bool) {
        if etat.enPause {
            self = .pause
        } else if let debut = etat.reposDebut, let fin = etat.reposFin {
            // Un intervalle à l'envers ferait planter l'affichage.
            self = perime || fin <= debut ? .reposFini : .repos(debut...fin)
        } else {
            self = .serie
        }
    }

    var enRepos: Bool {
        switch self {
        case .repos, .reposFini: return true
        case .serie, .pause: return false
        }
    }

    var titre: String {
        switch self {
        case .serie: return "En cours"
        case .repos: return "Repos"
        case .reposFini: return "On reprend"
        case .pause: return "En pause"
        }
    }
}

/// Apple coupe ce bandeau au-delà de 160 points de haut. Pendant le repos, la série partage donc la première ligne :
/// il reste deux lignes pour le nom de l'exercice.
struct EcranVerrouille: View {
    let seance: String
    let etat: SeanceAttributes.ContentState
    let moment: Moment

    private var premiereLigne: String {
        switch moment {
        case .serie: return seance
        case .pause: return moment.titre
        case .repos, .reposFini:
            // « Série 2 sur 4, avant 60 kg » : la charge n'a pas la place ici.
            let detail = etat.detail.prefix { $0 != "," && $0 != "(" }.trimmingCharacters(in: .whitespaces)
            guard !detail.isEmpty else { return moment.titre }
            let suite = detail.prefix(1).lowercased() + detail.dropFirst()
            // iOS redessine parfois ce bandeau bien après la fin du repos : le texte doit rester vrai une fois à 0:00.
            var aVenir = false
            if case .repos = moment { aVenir = detail.hasPrefix("Série") || detail.hasPrefix("Échauffement") }
            return "\(moment.titre), \(aVenir ? "puis " : "")\(suite)"
        }
    }

    var body: some View {
        let couleur = Color(hexa: etat.couleur)
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                Pierre(couleur: couleur).frame(width: 34, height: 34)
                VStack(alignment: .leading, spacing: 2) {
                    Text(premiereLigne)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(moment.enRepos ? couleur : .white.opacity(0.7))
                        .lineLimit(1)
                    Exercice(etat: etat, lignes: 2, avecDetail: !moment.enRepos)
                }
                .layoutPriority(1)
                Spacer(minLength: 4)
                Compteur(etat: etat, moment: moment)
                    .font(.system(size: 38, weight: .semibold, design: .rounded))
                    .foregroundStyle(moment.enRepos ? couleur : .white)
                    .frame(width: moment.enRepos ? 92 : 108, alignment: .trailing)
            }
            if case .repos(let duree) = moment { BarreRepos(duree: duree, couleur: couleur) }
            if moment.enRepos { Boutons(couleur: couleur) }
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}

/// L'exercice, et la série qui arrive.
struct Exercice: View {
    let etat: SeanceAttributes.ContentState
    let lignes: Int
    var avecDetail = true

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(etat.exercice).font(.headline).foregroundStyle(.white).lineLimit(lignes).minimumScaleFactor(0.85)
                .fixedSize(horizontal: false, vertical: lignes > 1)
            if avecDetail, !etat.detail.isEmpty {
                Text(etat.detail).font(.subheadline).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
            }
        }
    }
}

/// Le repos qui reste, ou la durée de la séance.
struct Compteur: View {
    let etat: SeanceAttributes.ContentState
    let moment: Moment

    var body: some View {
        Group {
            switch moment {
            case .repos(let duree):
                Text(timerInterval: duree, countsDown: true, showsHours: false)
            case .reposFini:
                Text("0:00")
            case .serie:
                Text(timerInterval: etat.debut...etat.debut.addingTimeInterval(8 * 3600), countsDown: false)
            case .pause:
                Text(Duration.seconds(etat.ecoule), format: .time(pattern: etat.ecoule >= 3600 ? .hourMinuteSecond : .minuteSecond))
            }
        }
        .monospacedDigit()
        .multilineTextAlignment(.trailing)
        .lineLimit(1)
        .minimumScaleFactor(0.6)
    }
}

struct BarreRepos: View {
    let duree: ClosedRange<Date>
    let couleur: Color

    var body: some View {
        ProgressView(timerInterval: duree, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
            .progressViewStyle(.linear)
            .tint(couleur)
    }
}

/// Avant iOS 17, un affichage en direct ne peut pas avoir de boutons : il reste lisible sans eux.
struct Boutons: View {
    let couleur: Color

    var body: some View {
        if #available(iOS 17.0, *) {
            HStack(spacing: 10) {
                Button(intent: RallongerRepos()) { etiquette("+15 s") }
                    .buttonStyle(.plain)
                    .background(.white.opacity(0.14), in: Capsule())
                    .foregroundStyle(.white)
                    .accessibilityLabel("Quinze secondes de repos en plus")
                Button(intent: PasserRepos()) { etiquette("Passer") }
                    .buttonStyle(.plain)
                    .background(couleur, in: Capsule())
                    .foregroundStyle(.black)
                    .accessibilityLabel("Passer le repos")
            }
        }
    }

    private func etiquette(_ texte: String) -> some View {
        Text(texte).font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, minHeight: 38)
    }
}

/// La pierre de Cisele, en facettes.
struct Pierre: View {
    let couleur: Color

    var body: some View {
        Canvas { dessin, taille in
            func point(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x * taille.width, y: y * taille.height) }
            func facette(_ points: [CGPoint], _ force: Double) {
                var trace = Path()
                trace.addLines(points)
                trace.closeSubpath()
                dessin.fill(trace, with: .color(couleur.opacity(force)))
            }
            let a = point(0.24, 0.14), b = point(0.76, 0.14), c = point(1, 0.4), d = point(0.5, 0.94), e = point(0, 0.4)
            let f = point(0.33, 0.4), g = point(0.67, 0.4), h = point(0.5, 0.14)
            facette([a, h, f], 0.95)
            facette([h, g, f], 0.72)
            facette([h, b, g], 0.9)
            facette([e, a, f], 0.6)
            facette([b, c, g], 0.55)
            facette([e, f, d], 0.78)
            facette([f, g, d], 1)
            facette([g, c, d], 0.48)
        }
        .accessibilityHidden(true)
    }
}

extension Color {
    /// « #rrggbb » ; blanc si la valeur est illisible.
    init(hexa: String) {
        let texte = hexa.hasPrefix("#") ? String(hexa.dropFirst()) : hexa
        guard texte.count == 6, let valeur = UInt32(texte, radix: 16) else {
            self = .white
            return
        }
        self.init(red: Double(valeur >> 16 & 0xff) / 255, green: Double(valeur >> 8 & 0xff) / 255, blue: Double(valeur & 0xff) / 255)
    }
}
