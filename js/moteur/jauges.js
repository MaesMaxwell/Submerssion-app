/**
 * Panneaux des jauges « jours », « rations » et « moral » : valeur du moment, ce
 * qu'elle change et comment la faire monter. Les chiffres viennent des règles,
 * jamais de l'interface. La jauge « à bord » ouvre la liste de l'équipage.
 */
import { REGLES } from './constantes.js';
import { besoin } from './famine.js';
import { moralEquipe, vitesseDuMoral } from './moral.js';

const s = (n) => (n > 1 ? 's' : '');

/** L'effet du moment, en clair : « Moral 62 : radeau 6 % plus rapide. » */
function effetDuMoral(moral) {
  const pct = Math.round(Math.abs(vitesseDuMoral(moral)) * 100);
  return pct ? `Moral ${moral} : radeau ${pct} % plus ${moral > 50 ? 'rapide' : 'lent'}.`
    : `Moral ${moral} : radeau à sa vitesse normale.`;
}

/**
 * Renvoie { jours, vivres, moral }, chacun { titre, valeur, effets, titreHausse, hausse }.
 * `voyage` : jours de mer estimés jusqu'au refuge ; `libelleMoral` : « correct », « fragile »…
 */
export function fichesDesJauges(etat, contenu, { voyage, libelleMoral }) {
  const jours = Math.max(0, etat.joursTotal - etat.jour + 1);
  const n = etat.equipage.length;
  const repas = n ? besoin(etat, contenu) : 0;
  const soirs = n ? Math.floor(etat.vivres / repas) : 0;
  const moral = moralEquipe(etat);
  return {
    jours: {
      titre: 'Jours',
      valeur: `Il vous reste ${jours} jour${s(jours)}.${!etat.fin && voyage ? ` Jusqu'au refuge : environ ${voyage} jour${s(voyage)} de mer.` : ''}`,
      effets: ['Chaque nuit, un jour passe.', 'À zéro, l\'eau recouvre tout : la partie est perdue.'],
      titreHausse: 'Comment en garder',
      hausse: ['On ne peut pas en regagner.',
        'Chaque fouille coûte 1 jour, et la même île rapporte de moins en moins.',
        'Le radeau va plus vite avec plus de monde, un bon moral et personne de blessé ou malade.'],
    },
    vivres: {
      titre: 'Rations',
      valeur: n ? `${etat.vivres} ration${s(etat.vivres)}. Le repas du soir en prend ${repas} : ${soirs ? `il y a à manger pour ${soirs} soir${s(soirs)}` : 'pas assez pour ce soir'}.`
        : `${etat.vivres} ration${s(etat.vivres)}.`,
      effets: ['Une ration : ce que mange une personne en un soir. Le groupe Cuisine en économise. S\'il en manque, des gens meurent.',
        'Peu de réserves : le moral baisse. De quoi manger 3 soirs ou plus : il monte.'],
      titreHausse: 'Comment en avoir plus',
      hausse: ['Fouillez une île : cela coûte 1 jour.', `Chaque outil à bord : +${REGLES.rationsParOutil} rations à chaque fouille.`, 'Certaines rencontres en mer en donnent.',
        `Une nouvelle personne à bord en apporte ${REGLES.vivresParRecrue}.`,
        'Pour en manger moins : le groupe Cuisine.'],
    },
    moral: {
      titre: 'Moral',
      // Équipage vide : avant le départ, personne n'est encore monté ; « plus personne » ne vaut qu'à la fin.
      valeur: n ? `${moral} sur 100 : ${libelleMoral}.` : etat.fin ? 'Il n\'y a plus personne à bord.' : 'Personne à bord pour l\'instant.',
      // Sans personne à bord, il n'y a pas d'effet à annoncer.
      effets: [...(n ? [effetDuMoral(moral)] : []), 'Plus il est haut, plus le radeau va vite et plus les fouilles rapportent.',
        'Sous 30, les fouilles rapportent encore moins.'],
      titreHausse: 'Comment le faire monter',
      hausse: ['Arrivez sur une île, fouillez, mangez à votre faim.', 'Soignez quelqu\'un avec un médicament.',
        'Encouragez une personne, une fois par jour\u00a0: touchez la case « à bord », puis son nom.',
        'Les morts, la faim et le mauvais temps le font baisser.'],
    },
  };
}
