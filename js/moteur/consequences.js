/**
 * Ce qu'un choix a changé, pour la carte de résultat. Lecture seule : on compare
 * l'état d'avant et d'après et on relit le récit de l'action, sans aucun tirage.
 * L'objet produit est du JSON simple : il est enregistré avec la partie.
 */
import { fiche } from './equipage.js';
import { moralEquipe } from './moral.js';
import { ileParId } from './traversee.js';
import { dilemmeParId } from './dilemmes.js';
import { reformuler, decrire, chances } from './vue.js';
import { probaRisque, changementsDeTablees } from './combos.js';
import { meilleurTotal } from './forces.js';
import { besoin } from './famine.js';
import { bossDeLActe } from './boss.js';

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
  [/^Terre !/, 'Arrivée'],
  [/^La fouille rapporte/, 'Fouille'],
];

const compter = (etat) => ({
  jours: Math.max(0, etat.joursTotal - etat.jour + 1),
  etapes: etat.ilesAtteintes,
  vivres: etat.vivres,
  bord: etat.equipage.length,
  moral: moralEquipe(etat),
  blesses: etat.equipage.filter((m) => m.estBlesse).length,
  malades: etat.equipage.filter((m) => m.estMalade).length,
  ...etat.inventaire,
});

/** Ordre d'affichage ; `moins` : une baisse est une bonne nouvelle. */
const VALEURS = [
  ['jours', 'Jours restants'], ['etapes', 'Étapes'], ['vivres', 'Rations'], ['bord', 'À bord'], ['moral', 'Moral'],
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
    case 'TRAVERSER': return 'Prendre la mer';
    case 'IGNORER': return 'Garder le cap';
    case 'APPROCHER': return 'Aller voir';
    case 'AFFRONTER': return 'Affronter';
    case 'RESTER': return 'Fouiller l\'île';
    case 'PAYER': return 'Acheter des papiers';
    case 'ABANDONNER': return 'La Douane recrute';
    case 'TENTER': {
      const b = contenu.boss.find((x) => x.id === avant.boss.id);
      return (b.manches[avant.boss.manche].forces ? b.verbes : b.verbesFin)[action.force];
    }
    case 'BUTIN': return action.genre === 'recrue' ? 'Une recrue' : 'Des médicaments';
    case 'RECRUTER': return `Accueillir ${fiche(contenu, action.id).nom}`;
    case 'CHOISIR': return dilemmeParId(contenu, avant.ecran.id).choix[action.choix].libelle;
    case 'SOIGNER': return action.id === null ? 'Nettoyer le radeau' : `Soigner ${fiche(contenu, action.id).nom}`;
    case 'CORPS': return action.accepter ? 'Manger les morts' : 'Rendre à la mer';
    case 'SACRIFIER': return n ? `Sacrifier ${n} personne${n > 1 ? 's' : ''}` : 'Ne tuer personne';
    case 'ENCOURAGER': return 'Encourager';
    // Le titre reprend le bouton touché (moteur/vue.js).
    case 'CONTINUER':
      if (avant.ecran.type === 'arrivee') return 'Monter le camp';
      if (avant.ecran.type === 'bilanNuit') return avant.lieu === 'mer' ? 'Reprendre la traversée' : 'Commencer la journée';
      return 'Passer la nuit';
    default: return 'Passer la nuit';
  }
}

/** Les tirages d'un choix de dilemme : arrivés ou non, avec leur probabilité. */
function tirages(avant, action, textes, contenu) {
  if (action.type !== 'CHOISIR') return [];
  return dilemmeParId(contenu, avant.ecran.id).choix[action.choix].risques.map((brut) => {
    const r = { ...brut, p: probaRisque(avant, contenu, brut) };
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
  const dilemme = action.type === 'CHOISIR' ? dilemmeParId(contenu, avant.ecran.id).choix[action.choix].risques : [];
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
  if (vers > de) {
    return { ton: 'bon', texte: `${vers === 2 ? 'Bonus amélioré' : 'Bonus actif'} : ${tablee.nom}, ${tablee.effets[vers - 1]}.` };
  }
  return { ton: 'mauvais', texte: `${vers ? 'Bonus réduit' : 'Bonus perdu'} : ${tablee.nom}, fini « ${tablee.effets[de - 1]} ».` };
});

/** Le total possible contre le boss de l'acte, avant et après, quand il a bougé. */
function contreLeBoss(avant, apres, contenu) {
  const b = bossDeLActe(apres, contenu);
  if (!b || apres.fin || avant.boss || apres.boss || !apres.equipage.length) return null;
  const de = meilleurTotal(avant, contenu, b);
  const vers = meilleurTotal(apres, contenu, b);
  return de === vers ? null : { nom: b.court, de, vers, seuil: b.seuil };
}

/** Une seule phrase, sobre dès qu'il y a un mort. */
function conclusion(c, contenu) {
  const p = contenu.textes.consequences;
  if (c.fin) return c.fin.victoire ? p.victoire : p.defaite;
  if (c.morts.length) return p.deuil;
  if (c.departs.length) return p.depart;
  if (c.recrues.length) return p.recrue;
  // Les jours qui passent ne jugent pas le choix.
  const notes = [...c.changements, ...c.ensuite].filter((x) => x.nom !== 'Jours restants');
  if (!notes.length) return c.causes.length ? p.neutre : p.rien;
  if (notes.every((x) => x.bon)) return p.bon;
  return notes.some((x) => x.bon) ? p.mitige : p.mauvais;
}

/** Résultat d'une action : de `avant` à `apres`, avec le récit `lignes`. */
export function consequences(avant, apres, action, lignes, contenu, jalon) {
  const partis = avant.equipage.filter((m) => !apres.equipage.some((x) => x.id === m.id));
  const DE = {
    famine: 'de faim', maladie: 'de maladie', noyade: 'noyade', accident: 'accident',
    cannibalisme: 'sacrifice, sur votre ordre',
  };
  // Sans cause de mort, la personne est partie vivante : ce n'est pas un deuil.
  const morts = partis.filter((m) => Object.hasOwn(apres.causes, m.id));
  const departs = partis.filter((m) => !Object.hasOwn(apres.causes, m.id));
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
    departs: departs.map((m) => fiche(contenu, m.id).nom),
    morts: morts.map((m) => ({ nom: fiche(contenu, m.id).nom, cause: DE[apres.causes[m.id]] ?? '' })),
    recrues: apres.equipage.filter((m) => !avant.equipage.some((x) => x.id === m.id)).map((m) => fiche(contenu, m.id).nom),
  };
  // Le risque de maladie est caché : on dit seulement dans quel sens il a bougé.
  if (apres.risque !== avant.risque) {
    const monte = apres.risque > avant.risque;
    c.causes.push({ genre: 'Santé', texte: `Le risque de maladie ${monte ? 'monte' : 'baisse'}.`, ton: monte ? 'mauvais' : 'bon' });
  }
  c.tablees = tablees(avant, apres, contenu);
  c.boss = contreLeBoss(avant, apres, contenu);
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
  && (r.departs === undefined || (Array.isArray(r.departs) && r.departs.every(texte)))
  && Array.isArray(r.recrues) && r.recrues.every(texte)
  && (r.tablees === undefined || liste(r.tablees, (x) => texte(x.texte)))
  && (r.boss === undefined || r.boss === null || (texte(r.boss.nom) && Number.isFinite(r.boss.vers)));
