/**
 * Choix entre deux personnes (PLAN_V4). Une arrivée attend dans `etat.enAttente` ; l'action se
 * termine, puis l'écran « Qui monte ? » propose un candidat par côté avant l'écran normal gardé
 * dans `ecran.suite`. `genre` : « quai » (les mains vides) ou « recrue » (en route, avec des rations).
 */
import { REGLES } from './constantes.js';
import { pondere } from './hasard.js';
import { fiche, creerMembre, souvenir } from './equipage.js';
import { tableeDe } from './combos.js';
import { finirAttente } from './quai.js';
import { bonusChef } from './bonus.js';
import { atout } from './competences.js';

/**
 * Deux candidats au plus, de groupes différents si possible. Les 11 de départ et les rares (une fois débloqués)
 * pèsent autant (`REGLES.quai.poidsRare`). Au quai, les refusés du jour ne reviennent pas. `exclus` : à ne pas reproposer.
 */
export function tirerCandidats(ctx, quai = false, exclus = []) {
  const { etat, contenu, rng } = ctx;
  const rares = new Set(contenu.deblocages.map((d) => d.id));
  const poids = (id) => (rares.has(id) ? REGLES.quai.poidsRare : 1);
  const ecartes = new Set([...(quai ? etat.quai.refuses : []), ...exclus]);
  const base = etat.pioche.filter((id) => !ecartes.has(id));
  if (!base.length) return [];
  // Un nouveau débloqué est proposé à coup sûr à la prochaine attente.
  const nouveau = quai ? etat.profil.aPresenter.find((id) => base.includes(id)) : undefined;
  if (nouveau) etat.profil.aPresenter = etat.profil.aPresenter.filter((id) => id !== nouveau);
  const a = nouveau ?? pondere(rng, base, poids);
  const reste = base.filter((id) => id !== a);
  if (!reste.length) return [a];
  const autres = reste.filter((id) => tableeDe(contenu, id).id !== tableeDe(contenu, a).id);
  return [a, pondere(rng, autres.length ? autres : reste, poids)];
}

/** Chef Merlin : une fois par jour d'attente, au quai. */
const relanceDuChef = (etat, contenu) => etat.enAttente[0]?.genre === 'quai' && !etat.quai.relance
  && bonusChef(etat, contenu, 'relance') > 0;
/** Deuxième regard : une fois par partie, à n'importe quel choix. */
const deuxiemeRegard = (etat, contenu) => !etat.usages?.regard && atout(etat, contenu, 'deuxiemeRegard');

/** Vrai si l'on peut changer les deux personnes : un droit restant et au moins deux autres à proposer. */
export function peutRelancer(etat, contenu) {
  if (!etat.enAttente.length || !(relanceDuChef(etat, contenu) || deuxiemeRegard(etat, contenu))) return false;
  const quai = etat.enAttente[0].genre === 'quai';
  const ecartes = new Set([...(quai ? etat.quai.refuses : []), ...(etat.ecran.candidats ?? [])]);
  return etat.pioche.filter((id) => !ecartes.has(id)).length >= 2;
}

/** Remplace les deux personnes proposées ; le droit du chef, qui revient, est utilisé d'abord. */
export function relancer(ctx) {
  const { etat, contenu } = ctx;
  if (relanceDuChef(etat, contenu)) etat.quai.relance = true;
  else etat.usages = { ...etat.usages, regard: true };
  return { ...etat.ecran, candidats: tirerCandidats(ctx, etat.enAttente[0].genre === 'quai', etat.ecran.candidats) };
}

/** Fait monter `id` : il quitte la pioche ; en route, il apporte des rations. */
export function embarquer(ctx, id, genre, medicament = false) {
  const { etat, contenu, rng } = ctx;
  etat.pioche = etat.pioche.filter((p) => p !== id);
  const membre = creerMembre(rng, id, etat.jour);
  etat.equipage.push(membre);
  souvenir(membre, `A embarqué le jour ${etat.jour}.`);
  const mots = contenu.textes.repliques.recrue;
  ctx.ligne(`${fiche(contenu, id).nom} rejoint l'équipage : « ${mots[etat.compteurs.recrues % mots.length]} »`, 'bon');
  etat.compteurs.recrues += 1;
  if (medicament) {
    etat.inventaire.medicaments += REGLES.atouts.mainTendue;
    ctx.ligne('Dans sa poche : 1 médicament.', 'bon');
  }
  if (genre === 'quai') return;
  const rations = REGLES.vivresParRecrue + (atout(etat, contenu, 'fondsDeSac') ? REGLES.atouts.fondsDeSac : 0);
  etat.vivres += rations;
  ctx.ligne(`Dans son sac : ${rations} rations.`, 'bon');
}

/**
 * Écran du prochain choix en attente, ou null quand la file est vide. Un candidat
 * seul embarque sans question ; personne à proposer : quelques rations (en route).
 */
export function prochainRecrutement(ctx) {
  const { etat } = ctx;
  while (etat.enAttente.length) {
    const du = etat.enAttente[0];
    const quai = du.genre === 'quai';
    const plein = etat.equipage.length >= REGLES.equipageMax;
    const candidats = plein ? [] : tirerCandidats(ctx, quai);
    if (candidats.length === 2) return { type: 'recrutement', candidats };
    etat.enAttente.shift();
    if (candidats.length) embarquer(ctx, candidats[0], du.genre, du.medicament);
    else if (!quai) {
      etat.vivres += REGLES.vivresParRecrueImpossible;
      ctx.ligne('Personne d\'autre ne peut monter à bord. Le radeau récupère quelques rations.', 'neutre');
    }
  }
  finirAttente(ctx);
  return null;
}
