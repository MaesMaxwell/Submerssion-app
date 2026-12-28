/**
 * Ce qu'un choix a changé, pour la carte de résultat. Lecture seule : on compare
 * l'état d'avant et d'après et on relit le récit de l'action, sans aucun tirage.
 * L'objet produit est du JSON simple : il est enregistré avec la partie.
 */
import { nomObjet } from './objets.js';
import { fiche } from './equipage.js';
import { moralEquipe } from './moral.js';
import { ileParId } from './traversee.js';
import { dilemmeParId, choixDe, selonBesoin } from './dilemmes.js';
import { negociationParId } from './negociations.js';
import { reformuler, decrire, chances } from './vue.js';
import { changementsDeTablees, avancee } from './combos.js';
import { besoin } from './famine.js';
import { activiteParId } from './activites.js';

/** Écrans qui ne font que raconter : la carte de résultat les remplace. */
export const INFORMATIFS = ['rapport', 'arrivee', 'bilanNuit'];

/** Lignes déjà dites par le titre, les valeurs ou le bandeau. */
const MUETTES = /^(Vous avez choisi|Le radeau (parcourt|avance)|Vous prenez la mer|Le repas du soir|(Vivres|Rations) en moins|Vous (récupérez|perdez) \d)/;

/** Genre d'une ligne du récit, d'après son début ou sa fin : la première règle gagne. */
const GENRES = [
  [/^Un accident survient|^Un sac tombe|^Vous échappez de peu|ne revient pas de la fouille/, 'Accident'],
  [/^Les (vivres|rations) ne suffisent pas|^Votre dernière réserve/, 'Famine'],
  [/^Réserves |^(Beaucoup|Peu) de nourriture/, 'Nourriture'],
  [/tombe malade|n'est plus malade/, 'Maladie'],
  [/se blesse|La blessure de/, 'Blessure'],
  [/^Terre !|^Traversée : /, 'Arrivée'],
  [/casse une planche|^Une planche casse/, 'Radeau'],
  [/^La fouille rapporte/, 'Fouille'],
];

const compter = (etat) => ({
  jours: Math.max(0, etat.joursTotal - etat.jour + 1),
  etapes: etat.ilesAtteintes,
  vivres: etat.vivres,
  bord: etat.equipage.length,
  moral: moralEquipe(etat),
  radeau: etat.radeau,
  blesses: etat.equipage.filter((m) => m.estBlesse).length,
  malades: etat.equipage.filter((m) => m.estMalade).length,
  ...etat.inventaire,
});

/** Ordre d'affichage ; `moins` : une baisse est une bonne nouvelle. */
const VALEURS = [
  ['jours', 'Jours restants'], ['etapes', 'Étapes'], ['vivres', 'Rations'], ['bord', 'À bord'], ['moral', 'Moral'],
  ['radeau', 'Planches'],
  ['blesses', 'Blessés', true], ['malades', 'Malades', true], ['medicaments', 'Médicaments'],
  ['outils', 'Outils'], ['armes', 'Armes'], ['artefacts', 'Objets anciens'],
];

function changements(avant, apres) {
  const a = compter(avant);
  const b = compter(apres);
  return VALEURS
    // Sans personne à bord, le moral n'a plus de sens.
    .filter(([cle]) => a[cle] !== b[cle] && (cle !== 'moral' || apres.equipage.length))
    .map(([cle, nom, moins]) => ({ nom, avant: a[cle], apres: b[cle], bon: moins ? b[cle] < a[cle] : b[cle] > a[cle] }));
}

/** Le choix fait, avec les mêmes mots que sur la carte. */
function intitule(avant, action, contenu) {
  const n = action.nombre;
  switch (action.type) {
    case 'EXPLORER': return 'Fouiller l\'île';
    case 'REPARER': return 'Réparer le radeau';
    case 'COLMATER': return action.id ? contenu.textes.fuite[action.id].bouton : contenu.textes.fuite.rien;
    case 'TRAVERSER': return 'Prendre la mer';
    case 'IGNORER': return 'Garder le cap';
    case 'MINI_CONCLURE': case 'MINI_PASSER': case 'MINI_INTERROMPU': {
      const { id, envoi, victime } = avant.miniJeu;
      // Un sauvetage porte le titre du geste choisi, comme sans mini-jeu.
      if (id === 'repecher') return intitule(avant, { type: 'SAUVER', id: envoi }, contenu);
      return contenu.minijeux[id].titre.replace('{nom}', victime ? fiche(contenu, victime).nom : '');
    }
    case 'PARTIR': return 'Partir';
    case 'APPROCHER': return 'Aller voir';
    case 'SAUVER': {
      if (action.id === null) return 'Ne rien faire';
      const objet = contenu.objets.find((o) => o.id === action.id);
      return objet ? `Lancer : ${objet.nom}` : `Envoyer ${fiche(contenu, action.id).nom}`;
    }
    case 'BUTIN': return action.genre === 'recrue' ? 'Une recrue' : 'Des médicaments';
    case 'RECRUTER': return `Accueillir ${fiche(contenu, action.id).nom}`;
    case 'CHOISIR': return choixDe(contenu, avant.ecran)[action.choix].libelle;
    case 'PASSER_CHEMIN': return 'Passer son chemin';
    case 'SOIGNER': return action.id === null ? 'Nettoyer le radeau' : `Soigner ${fiche(contenu, action.id).nom}`;
    case 'CORPS': return action.accepter ? 'Manger les morts' : 'Rendre à la mer';
    case 'SACRIFIER': return n ? `Sacrifier ${n} personne${n > 1 ? 's' : ''}` : 'Ne tuer personne';
    case 'ENCOURAGER': return 'Encourager';
    case 'SOIR': return action.id ? activiteParId(contenu, action.id).titre : contenu.textes.soir.dormir;
    // Le titre reprend le bouton touché (moteur/vue.js).
    case 'CONTINUER':
      if (avant.ecran.type === 'negociation') return negociationParId(contenu, avant.negociation.id).titre;
      if (avant.ecran.type === 'arrivee') return 'Monter le camp';
      if (avant.ecran.type === 'bilanNuit') return avant.lieu === 'mer' ? 'Reprendre la traversée' : 'Commencer la journée';
      return avant.ecran.eclair ? 'Continuer' : 'Passer la nuit';
    default: return 'Passer la nuit';
  }
}

/** Les tirages d'un choix de dilemme : arrivés ou non, avec leur probabilité. */
function tirages(avant, action, textes, contenu) {
  if (action.type !== 'CHOISIR') return [];
  // Mêmes gains que ceux appliqués : le besoin se lit sur l'état d'avant le choix.
  return selonBesoin(avant, contenu, choixDe(contenu, avant.ecran)[action.choix]).risques.map((r) => {
    const effets = Object.entries(r.effets).map(([k, v]) => decrire(k, v, true));
    const heureux = effets.every((e) => e.ton === 'bon');
    const arrive = textes.includes(r.texte);
    if (arrive) {
      return { genre: heureux ? 'Chance réussie' : 'Pas de chance', texte: `${r.texte} (${chances(r.p)})`, ton: heureux ? 'bon' : 'mauvais' };
    }
    const enjeu = effets.map((e) => e.texte.replace(/ \([^)]*\)$/, '')).join(', ');
    return { genre: heureux ? 'Chance ratée' : 'Risque évité', texte: `${chances(r.p)} : ${enjeu}.`, ton: heureux ? 'mauvais' : 'bon' };
  });
}

/** Pourquoi les valeurs ont bougé : tirages, météo, accidents, événements. */
function causes(avant, apres, action, lignes, contenu) {
  const risques = tirages(avant, action, lignes.map((l) => l.texte), contenu);
  const dilemme = action.type === 'CHOISIR' ? choixDe(contenu, avant.ecran)[action.choix].risques : [];
  const dejaDits = new Set(dilemme.map((r) => r.texte));
  const meteos = [...Object.values(contenu.textes.meteo), ...Object.values(contenu.textes.meteoBis ?? {}).flat()];
  const ile = ileParId(contenu, avant.ileActuelle);
  const cible = ileParId(contenu, apres.destination ?? avant.destination ?? apres.ileActuelle);
  const evenements = [...contenu.iles.flatMap((i) => i.evenements), ...(contenu.evenementsEquipe ?? [])];
  // Morts et recrues ont leur propre rubrique.
  const morts = avant.equipage.filter((m) => !apres.equipage.some((x) => x.id === m.id)).map((m) => `${fiche(contenu, m.id).nom} `);
  const arrivants = apres.equipage.filter((m) => !avant.equipage.some((x) => x.id === m.id))
    .map((m) => `${fiche(contenu, m.id).nom} rejoint`);
  const recit = lignes
    .filter((l) => !MUETTES.test(l.texte) && !dejaDits.has(l.texte))
    .filter((l) => !morts.some((n) => l.texte.startsWith(n)) && !arrivants.some((n) => l.texte.startsWith(n)))
    .map((l) => {
      let genre = GENRES.find(([motif]) => motif.test(l.texte))?.[1] ?? '';
      if (meteos.some((t) => l.texte.startsWith(t)) || (cible?.texteMeteo && l.texte.startsWith(`${cible.texteMeteo} :`))) genre = 'Météo';
      if (evenements.some((e) => l.texte.startsWith(`${e.titre}. `))) genre = 'Événement';
      return { genre, texte: reformuler(l).texte, ton: l.ton };
    });
  // Une fouille sur une île dangereuse sans accident : on le dit aussi.
  if (action.type === 'EXPLORER' && ile?.danger > 0 && !recit.some((c) => c.genre === 'Accident')) {
    risques.push({ genre: 'Sans accident', texte: 'l\'île était dangereuse, mais personne n\'est blessé.', ton: 'bon' });
  }
  // Au départ rien n'est encore mangé : dit, pour que l'annonce ne semble pas fausse.
  if (action.type === 'TRAVERSER' && apres.lieu === 'mer') {
    recit.push({ genre: 'En route', texte: `Le repas se prend chaque soir : −${besoin(apres, contenu)} rations.`, ton: 'neutre' });
  }
  return [...risques, ...recit];
}

/** Les bonus de groupe qui s'activent, s'améliorent ou se perdent. */
const tablees = (avant, apres, contenu) => changementsDeTablees(avant, apres, contenu).map(({ tablee, de, vers }) => {
  const ton = vers > de ? 'bon' : 'mauvais';
  if (!vers) return { ton, texte: `Bonus perdu : ${tablee.nom}. Plus personne de ce groupe à bord.` };
  const titre = vers > de ? (de ? 'Bonus amélioré' : 'Bonus actif') : 'Bonus réduit';
  return { ton, texte: `${titre} : ${tablee.nom}. ${tablee.effets[vers - 1]}` };
});

/** Les combos qui s'allument ou s'arrêtent, dits dans le même bilan que les bonus de groupe. */
function combosChanges(avant, apres, contenu) {
  const t = contenu.textes.combos;
  const avantActifs = new Set(avancee(avant, contenu).filter((x) => x.actif).map((x) => x.combo.id));
  return avancee(apres, contenu).filter((x) => x.actif !== avantActifs.has(x.combo.id)).map(({ combo, actif }) => (actif
    ? { ton: 'bon', texte: `${t.allume.replace('{nom}', combo.nom)} ${combo.texte}` }
    : { ton: 'mauvais', texte: t.eteint.replace('{nom}', combo.nom) }));
}

/** Une seule phrase, sobre dès qu'il y a un mort. */
function conclusion(c, contenu) {
  const p = contenu.textes.consequences;
  if (c.fin) return c.fin.victoire ? p.victoire : p.defaite;
  if (c.morts.length) return p.deuil;
  if (c.recrues.length) return p.recrue;
  // Les jours qui passent ne jugent pas le choix.
  const notes = [...c.changements, ...c.ensuite].filter((x) => x.nom !== 'Jours restants');
  if (!notes.length) return c.causes.length ? p.neutre : p.rien;
  if (notes.every((x) => x.bon)) return p.bon;
  return notes.some((x) => x.bon) ? p.mitige : p.mauvais;
}

/**
 * Le repas, à part du total : « repas −3 » reste visible même quand des gains le couvrent.
 * `repas` : rations mangées (0 : offert) ; `autres` : tout le reste (prises, pertes), par différence.
 * null quand aucun repas n'a été servi pendant cette action.
 */
function repasDuSoir(avant, apres, lignes) {
  const l = lignes.find((x) => x.texte.startsWith('Le repas du soir'));
  if (!l) return null;
  const repas = Number(/: (\d+) ration/.exec(l.texte)?.[1] ?? 0);
  return { repas, autres: apres.vivres - avant.vivres + repas };
}

/** Résultat d'une action : de `avant` à `apres`, avec le récit `lignes`. */
export function consequences(avant, apres, action, lignes, contenu, jalon) {
  const partis = avant.equipage.filter((m) => !apres.equipage.some((x) => x.id === m.id));
  const DE = {
    famine: 'de faim', maladie: 'de maladie', noyade: 'noyade', enlevement: 'enlèvement', accident: 'accident',
    cannibalisme: 'sacrifice, sur votre ordre',
  };
  const morts = partis.filter((m) => Object.hasOwn(apres.causes, m.id));
  const c = {
    version: 1,
    choix: intitule(avant, action, contenu),
    fin: apres.fin ? { victoire: apres.fin.victoire } : null,
    grave: partis.length > 0 || ['CORPS', 'SACRIFIER'].includes(action.type),
    note: false,
    // Avec un jalon, la part du choix et celle de la mer sont comptées à part.
    changements: changements(avant, jalon?.etat ?? apres),
    ensuite: jalon ? changements(jalon.etat, apres) : [],
    causes: causes(avant, apres, action, lignes, contenu),
    morts: morts.map((m) => ({ nom: fiche(contenu, m.id).nom, cause: DE[apres.causes[m.id]] ?? '' })),
    recrues: apres.equipage.filter((m) => !avant.equipage.some((x) => x.id === m.id)).map((m) => fiche(contenu, m.id).nom),
  };
  // Le risque de maladie est caché : on dit seulement dans quel sens il a bougé.
  if (apres.risque !== avant.risque) {
    const monte = apres.risque > avant.risque;
    c.causes.push({ genre: 'Santé', texte: `Le risque de maladie ${monte ? 'monte' : 'baisse'}.`, ton: monte ? 'mauvais' : 'bon' });
  }
  c.tablees = [...tablees(avant, apres, contenu), ...combosChanges(avant, apres, contenu)];
  // Un objet trouvé est montré à part, avec son logo.
  const trouve = (apres.objets ?? []).find((o) => !(avant.objets ?? []).includes(o));
  if (trouve) c.objet = { id: trouve, texte: contenu.textes.objets.trouve.replace('{objet}', nomObjet(contenu, trouve)) };
  const repas = repasDuSoir(avant, apres, lignes);
  if (repas) Object.assign(c, repas);
  // Ce que l'activité du soir a coûté n'est pas « perdu » : la carte le nomme autrement.
  if (action.type === 'SOIR' && action.id) c.soir = true;
  c.phrase = conclusion(c, contenu);
  return c;
}

const liste = (v, valide) => Array.isArray(v) && v.every((x) => x !== null && typeof x === 'object' && valide(x));
const texte = (v) => typeof v === 'string';

/** Vrai si un résultat relu de la sauvegarde peut s'afficher. */
export const resultatLisible = (r) => r !== null && typeof r === 'object' && r.version === 1
  && texte(r.choix) && texte(r.phrase)
  && liste(r.changements, (x) => texte(x.nom) && Number.isFinite(x.avant) && Number.isFinite(x.apres))
  && (r.ensuite === undefined || liste(r.ensuite, (x) => texte(x.nom) && Number.isFinite(x.avant) && Number.isFinite(x.apres)))
  && liste(r.causes, (x) => texte(x.genre) && texte(x.texte))
  && liste(r.morts, (x) => texte(x.nom) && texte(x.cause))
  && Array.isArray(r.recrues) && r.recrues.every(texte)
  && (r.objet === undefined || (texte(r.objet?.id) && texte(r.objet?.texte)))
  && (r.tablees === undefined || liste(r.tablees, (x) => texte(x.texte)));
