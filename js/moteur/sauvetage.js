/**
 * Quelqu'un à l'eau (PLAN_V6 § 3). Par gros temps, une carte nomme la personne et demande qui plonge ou quoi
 * lancer. Ici le nom est donné : l'accident a déjà eu lieu. Corde, bouée ou Marin en forme sauvent à coup sûr ;
 * quelqu'un d'autre risque de disparaître avec elle ; ne rien faire la perd. Protections comprises.
 */
import { REGLES } from './constantes.js';
import { choisir, chance } from './hasard.js';
import { fiche, tuer } from './equipage.js';
import { changerMoralDe } from './moral.js';
import { groupesDe, mortEvitable } from './combos.js';
import { bonusChef } from './bonus.js';
import { aObjet } from './objets.js';
import { atout } from './competences.js';

const OBJETS = ['corde', 'bouee'];
const enfant = (contenu, id) => fiche(contenu, id)?.age === 'enfant';

/** Par gros temps : tire la personne tombée (jamais Emma). Rend true si la carte doit s'ouvrir. */
export function tomber(ctx, arret) {
  const { etat, contenu, rng } = ctx;
  const { chance: p, equipageMin, max } = REGLES.aLEau;
  if (etat.equipage.length < equipageMin || etat.compteurs.aLEau >= max || !chance(rng, p)) return false;
  const possibles = etat.equipage.filter((m) => !enfant(contenu, m.id));
  if (!possibles.length) return false;
  etat.aLEau = { victime: choisir(rng, possibles).id, arret };
  etat.compteurs.aLEau += 1;
  return true;
}

/** Ceux qui peuvent plonger : ni la victime, ni Emma, ni blessé, ni malade. */
export const sauveteurs = (etat, contenu) => etat.equipage.filter((m) => m.id !== etat.aLEau?.victime
  && !enfant(contenu, m.id) && !m.estBlesse && !m.estMalade);

export const marin = (etat, contenu, id) => groupesDe(etat, contenu, id).includes('mer');

/** Les envois possibles : objets à bord, puis personnes, puis null (ne rien faire). */
export const envois = (etat, contenu) => [...OBJETS.filter((o) => aObjet(etat, o)),
  ...sauveteurs(etat, contenu).map((m) => m.id), null];

/** Chef Leclerc à bord : la personne revient toujours. */
export const leclerc = (etat, contenu) => bonusChef(etat, contenu, 'sansNoyade') > 0;

/** Protection qui annulerait la mort maintenant : « noe », « rescapes » ou ''. */
export function protection(etat, contenu) {
  if (leclerc(etat, contenu) || !mortEvitable(etat, contenu, 'noyade')) return '';
  return bonusChef(etat, contenu, 'premiereMort') && !etat.mortAnnulee ? 'noe' : 'rescapes';
}

/** Vrai si l'envoi `id` sauve à coup sûr : chef Leclerc, objet ou Marin. */
export const envoiSur = (etat, contenu, id) => leclerc(etat, contenu) || OBJETS.includes(id)
  || (id !== null && marin(etat, contenu, id));

/** Bons nageurs : ce qui multiplie le risque de perdre les deux (1 sans la compétence). */
export const facteurNageurs = (etat, contenu) => (atout(etat, contenu, 'bonsNageurs') ? REGLES.atouts.bonsNageurs : 1);

/**
 * Applique l'envoi `id` (objet, personne ou null). `jeu` : { issue (0 raté, 1 moyen, 2 réussi), tirage } quand
 * le mini-jeu a été joué ; sans lui, la règle d'avant (celle du résultat moyen). Rend { arret }.
 */
export function sauver(ctx, id, jeu = null) {
  const { etat, contenu, rng } = ctx;
  const { victime, arret } = etat.aLEau;
  const membre = (x) => etat.equipage.find((m) => m.id === x);
  const v = membre(victime);
  const nom = ctx.nom(v);
  const objet = OBJETS.includes(id);
  const sauveteur = id !== null && !objet ? membre(id) : null;
  const t = contenu.textes.aLEau.resultat;
  const dire = (texte) => texte.replace('{nom}', nom).replace('{sauveteur}', sauveteur ? ctx.nom(sauveteur) : '');
  const sur = envoiSur(etat, contenu, id);
  etat.aLEau = null;
  // Joué : le tirage a été fait avant le premier geste, le geste ne change que le seuil.
  const nageurs = facteurNageurs(etat, contenu);
  const perdus = () => (jeu ? jeu.tirage < REGLES.miniJeux.sauvetage.risque[jeu.issue] * nageurs
    : chance(rng, REGLES.aLEau.echec * nageurs));
  if (sur && jeu) repeche(ctx, { id, v, nom, sauveteur, issue: jeu.issue, dire });
  else if (sur || (sauveteur && !perdus())) {
    ctx.ligne(dire(sauveteur ? t.sauvePar : t.sauve), 'bon');
  } else if (sauveteur) {
    // La personne tombée d'abord : c'est elle qu'une protection garde.
    const garde = !tuer(ctx, v, 'noyade');
    const perdu = tuer(ctx, sauveteur, 'noyade');
    if (!garde && perdu) ctx.ligne(dire(t.deux), 'mauvais');
  } else if (tuer(ctx, v, 'noyade')) ctx.ligne(dire(t.seul), 'mauvais');
  return { arret };
}

/** Sauvetage sûr joué : réussi, du moral ; raté, la personne remonte malade. */
function repeche(ctx, { id, v, nom, sauveteur, issue, dire }) {
  const { etat, contenu } = ctx;
  const t = contenu.minijeux.repecher.resultat;
  const objet = contenu.objets.find((o) => o.id === id);
  if (issue === 0) {
    v.estMalade = true;
    ctx.nouveaute('maladie');
    ctx.ligne(t.malade.replace('{nom}', nom), 'mauvais');
    return;
  }
  const moral = issue === 2 ? REGLES.miniJeux.sauvetage.moral : 0;
  const texte = sauveteur ? dire(moral ? t.fier : t.sauve)
    : `${t.objet.replace('{nom}', nom).replace('{objet}', objet?.nom.toLowerCase() ?? '')}${moral ? ` +${moral} de moral.` : ''}`;
  ctx.ligne(texte, 'bon');
  if (moral) for (const m of etat.equipage) changerMoralDe(m, moral);
}
