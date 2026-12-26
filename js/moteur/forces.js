/**
 * Les quatre forces (PLAN_V3 § 2) et ce qu'elles valent face à un boss : points,
 * prix, taxe, meilleur total possible et ce qui manque. Tout est certain : aucune
 * de ces fonctions ne tire au sort, et la pastille, la halte et les manches lisent
 * les mêmes. Elles travaillent sur des copies, sauf `payerRegle` et `payerPrix`.
 */
import { SEUILS_FORCES } from './constantes.js';
import { inaptes } from './equipage.js';
import { moralEquipe } from './moral.js';
import { vitesse } from './traversee.js';
import { besoin } from './famine.js';
import { niveau as niveauTablee } from './combos.js';

export const FORCES = {
  // Affichées comme des « atouts » ; `compte` et `cout` remplissent le tableau des règles du boss.
  voile: { nom: 'Vitesse', unite: 'de vitesse', un: 'de vitesse', compte: 'vitesse du radeau', seuils: SEUILS_FORCES.voile, prix: '1 jour' },
  bras: { nom: 'Équipage', unite: 'personnes en forme', un: 'personne en forme', compte: 'personnes ni blessées ni malades', seuils: SEUILS_FORCES.bras, prix: 'risque de blessé (1 sur 3)', quand: ', si vous passez' },
  vivres: { nom: 'Nourriture', unite: 'repas d\'avance', un: 'repas d\'avance', compte: 'repas d\'avance', seuils: SEUILS_FORCES.vivres, prix: '1 repas' },
  coeur: { nom: 'Moral', unite: 'de moral', un: 'de moral', compte: 'jauge Moral', seuils: SEUILS_FORCES.coeur, prix: '10 de moral' },
};

/** « vitesse 64 », « 1 personne en forme », « 3 repas d'avance ». */
export const enClair = (force, valeur) => (force === 'voile' ? `vitesse ${valeur}`
  : `${valeur} ${valeur > 1 ? FORCES[force].unite : FORCES[force].un}`);

/** La mesure brute d'une force, telle qu'elle se compare aux seuils. */
export function mesure(etat, contenu, force) {
  if (force === 'voile') return Math.round(vitesse(etat, contenu));
  if (force === 'bras') return etat.equipage.length - inaptes(etat);
  if (force === 'vivres') return Math.floor(etat.vivres / besoin(etat, contenu));
  return moralEquipe(etat);
}

/** Niveau 0 à 4 : nombre de seuils atteints. */
export const niveauDeForce = (force, valeur) => FORCES[force].seuils.filter((s) => valeur >= s).length;

/** Points ajoutés par la tablée liée à la force (+1 à trois, +2 à quatre). */
export function bonusTablee(etat, contenu, force) {
  const t = contenu.tablees.find((x) => x.force === force);
  return t ? niveauTablee(etat, contenu, t.id) : 0;
}

/** Points marqués en employant `force` maintenant. */
export function points(etat, contenu, force, penalite = 0, plus = {}) {
  const total = niveauDeForce(force, mesure(etat, contenu, force)) + bonusTablee(etat, contenu, force)
    + (plus[force] ?? 0);
  return Math.max(0, total - penalite);
}

/** La voile coûte un jour : impossible s'il n'en reste qu'un. */
export const forcePossible = (etat, force) => force !== 'voile' || etat.joursTotal - etat.jour + 1 >= 2;

/** Copie légère : seuls les champs que les prix et la taxe modifient sont recopiés. */
export const copie = (etat) => ({ ...etat, equipage: etat.equipage.map((m) => ({ ...m })) });

/** Coût de la traversée jusqu'au boss : un jour, sans jamais noyer le radeau. */
export function payerTraversee(etat) {
  if (etat.jour < etat.joursTotal) etat.jour += 1;
}

/**
 * Règle spéciale, au début d'une manche. « taxe » : 1 vivre pour deux personnes.
 * Renvoie { cout, penalite }.
 */
export function payerRegle(etat, boss) {
  if (boss.regle !== 'taxe') return { cout: 0, penalite: 0 };
  const cout = Math.ceil(etat.equipage.length / 2);
  if (etat.vivres < cout) return { cout: 0, penalite: 1 };
  etat.vivres -= cout;
  return { cout, penalite: 0 };
}

/** Le prix d'une force, payé après avoir marqué. Le blessé des Bras est tiré après le boss. */
export function payerPrix(etat, contenu, force) {
  if (force === 'voile') etat.jour += 1;
  if (force === 'vivres') etat.vivres = Math.max(0, etat.vivres - besoin(etat, contenu));
  if (force === 'coeur') for (const m of etat.equipage) m.moral = Math.max(0, m.moral - 10);
}

/** Les deux forces proposées à la manche `i` : la dernière oppose celles qui restent. */
export const forcesDeManche = (boss, i, utilisees) => boss.manches[i].forces
  ?? Object.keys(FORCES).filter((f) => !utilisees.includes(f));

/**
 * Meilleur total atteignable et l'ordre des forces qui le donne.
 * `taxee` : la règle de la manche courante est déjà payée, avec `penalite`.
 */
export function explorerManches(etat, contenu, boss, { manche = 0, utilisees = [], taxee = false, penalite = 0, plus = {} } = {}) {
  if (manche >= boss.manches.length) return { total: 0, chemin: [] };
  const base = copie(etat);
  const amende = taxee ? penalite : payerRegle(base, boss).penalite;
  let meilleur = { total: 0, chemin: [] };
  for (const force of forcesDeManche(boss, manche, utilisees).filter((f) => forcePossible(base, f))) {
    const suite = copie(base);
    const gain = points(suite, contenu, force, amende, plus);
    payerPrix(suite, contenu, force);
    const r = explorerManches(suite, contenu, boss, { manche: manche + 1, utilisees: [...utilisees, force], plus });
    if (!meilleur.chemin.length || gain + r.total > meilleur.total) {
      meilleur = { total: gain + r.total, chemin: [force, ...r.chemin] };
    }
  }
  return meilleur;
}

/** Meilleur total possible « aujourd'hui » : recours de la halte, traversée et règle comprises. */
export function meilleurTotal(etat, contenu, boss, plus = {}) {
  const e = copie(etat);
  payerTraversee(e);
  return (etat.halte?.points ?? 0) + explorerManches(e, contenu, boss, { plus }).total;
}

/**
 * Ce qui reste après le boss le long du meilleur enchaînement, sans le butin :
 * { soirs, jours }. Le blessé des Bras, tiré ensuite, n'est pas compté.
 */
export function apresBoss(etat, contenu, boss) {
  const e = copie(etat);
  payerTraversee(e);
  for (const force of explorerManches(e, contenu, boss).chemin) {
    payerRegle(e, boss);
    payerPrix(e, contenu, force);
  }
  return { soirs: Math.floor(e.vivres / besoin(e, contenu)), jours: Math.max(0, e.joursTotal - e.jour + 1) };
}

/** Points par force le long du meilleur enchaînement d'aujourd'hui. */
function parForce(etat, contenu, boss, plus = {}) {
  const e = copie(etat);
  payerTraversee(e);
  const gains = {};
  for (const force of explorerManches(e, contenu, boss, { plus }).chemin) {
    const { penalite } = payerRegle(e, boss);
    gains[force] = points(e, contenu, force, penalite, plus);
    payerPrix(e, contenu, force);
  }
  return gains;
}

/** Plus petit ajout (vivres ou moral) qui fait gagner un point, ou 0 s'il n'y en a pas. */
function ajoutUtile(etat, contenu, boss, total, maximum, ajouter) {
  for (let k = 1; k <= maximum; k += 1) {
    const e = copie(etat);
    ajouter(e, k);
    if (meilleurTotal(e, contenu, boss) > total) return k;
  }
  return 0;
}

/**
 * Ce qui manque contre un boss : { total, manque, pistes }. Chaque piste rapporte
 * au moins un point de plus ; la liste est vide quand le seuil est atteint.
 * `ajouts: false` écarte ce qu'il faudrait aller chercher (vivres, monde, moral, vent) ;
 * `soins: false` écarte la piste « soigner ».
 */
export function ceQuiManque(etat, contenu, boss, { ajouts = true, soins = true } = {}) {
  const total = meilleurTotal(etat, contenu, boss);
  const manque = Math.max(0, boss.seuil - total);
  if (!manque) return { total, manque, pistes: [], reste: 0 };
  const pistes = [];
  let meilleurGain = 0;
  const avant = parForce(etat, contenu, boss);
  /** Note la piste avec son gain réel et la force qui en profite. */
  const noter = (texte, modifie, plus = {}) => {
    const gain = meilleurTotal(modifie, contenu, boss, plus) - total;
    const apres = parForce(modifie, contenu, boss, plus);
    const noms = Object.keys(apres).filter((x) => apres[x] > (avant[x] ?? 0)).map((x) => FORCES[x].nom);
    meilleurGain = Math.max(meilleurGain, gain);
    pistes.push(`${texte} : +${gain}${noms.length ? ` ${noms.join(' et ')}` : ''}`);
  };
  const gagne = (force) => meilleurTotal(etat, contenu, boss, { [force]: 1 }) > total;
  const prochain = (force) => FORCES[force].seuils.find((s) => s > mesure(etat, contenu, force));

  if (soins && inaptes(etat)) {
    const soigne = copie(etat);
    soigne.equipage.forEach((m) => { m.estBlesse = false; m.estMalade = false; });
    if (meilleurTotal(soigne, contenu, boss) > total) noter('soigner blessés et malades', soigne);
  }
  // `reste` : ce qui manquerait encore après la meilleure piste, prise seule.
  const bilan = () => ({ total, manque, pistes, reste: Math.max(0, manque - meilleurGain) });
  if (!ajouts) return bilan();
  const vivres = ajoutUtile(etat, contenu, boss, total, 80, (e, k) => { e.vivres += k; });
  if (vivres) {
    const e = copie(etat);
    e.vivres += vivres;
    noter(`${vivres} ration${vivres > 1 ? 's' : ''} de plus`, e);
  }
  const bras = prochain('bras') - mesure(etat, contenu, 'bras');
  if (bras > 0 && gagne('bras')) noter(`${bras} personne${bras > 1 ? 's' : ''} en forme de plus`, etat, { bras: 1 });
  for (const t of contenu.tablees) {
    const n = etat.equipage.filter((m) => t.membres.includes(m.id)).length;
    if ((n === 2 || n === 3) && gagne(t.force)) noter(`une ${n === 2 ? '3e' : '4e'} personne ${t.de}`, etat, { [t.force]: 1 });
  }
  const moral = ajoutUtile(etat, contenu, boss, total, 100 - moralEquipe(etat),
    (e, k) => { e.equipage.forEach((m) => { m.moral = Math.min(100, m.moral + k); }); });
  if (moral) {
    const e = copie(etat);
    e.equipage.forEach((m) => { m.moral = Math.min(100, m.moral + moral); });
    noter(`+${moral} de moral`, e);
  }
  const vent = prochain('voile') - mesure(etat, contenu, 'voile');
  if (vent > 0 && gagne('voile')) noter(`+${vent} de vitesse`, etat, { voile: 1 });
  return bilan();
}
