/**
 * Repêcher quelqu'un (mini-jeu n° 11, design/specs/14) : toucher quand la personne est en haut de la vague.
 * Sans mouvement : on lit le courant et l'on choisit où lancer, sans chronomètre. Aucun tirage ni calcul de
 * risque ici : la victime, l'envoi et le sort sont déjà enregistrés par le moteur.
 */
import { el, surEvenement } from '../dom.js';
import { sprite, choisirCase } from './sprite.js';

const MONTEE = 300; // la personne monte : elle prévient
const PAUSE = 900; // après un lancer, avant la vague suivante

/** L'image de ce qu'on envoie. */
const envoye = (m) => (m.envoi === 'corde' || m.envoi === 'bouee' ? m.envoi : 'nageur');

/** `outils` : { essai, choisir(choix), attendre, annuler, calme }. Rend { maj(m), arreter(), reprendre() }. */
export function repecher(zone, m, outils) {
  if (outils.calme) return surImage(zone, m, outils);
  const mer = el('button', { type: 'button', class: 'jeu-cible repecher-mer', 'aria-label': m.consigne });
  const personne = sprite('personne_vague', 0, 'repecher-personne');
  const lancer = el('span', { class: 'repecher-lancer' });
  mer.append(personne, lancer);
  zone.append(mer);
  let vue = m;
  let phase = 'repos'; // repos, bas, montee, haut
  let passee = false; // un sommet vient de passer : un toucher juste après est « trop tard »

  const poser = (nom, pose) => {
    phase = nom;
    mer.classList.toggle('haut', nom === 'haut');
    choisirCase(personne, pose);
  };

  /** Une vague : en bas, montée, sommet ; sans toucher elle ne compte pas. */
  function vague() {
    if (vue.fini) { phase = 'repos'; return; }
    lancer.replaceChildren();
    const { vague: duree, fenetre } = vue.disposition;
    const bas = duree - fenetre - MONTEE;
    poser('bas', 0);
    outils.attendre(bas / 2, () => { passee = false; });
    outils.attendre(bas, () => {
      poser('montee', 1);
      outils.attendre(MONTEE, () => {
        poser('haut', 2);
        outils.attendre(fenetre, () => { passee = true; vague(); });
      });
    });
  }

  const toucher = () => {
    if (phase === 'repos' || vue.fini) return;
    const reussi = phase === 'haut';
    const mot = reussi ? vue.mots.attrape : phase === 'bas' && passee ? vue.mots.tard : vue.mots.tot;
    outils.annuler();
    phase = 'repos';
    passee = false;
    const objet = sprite(envoye(vue), 1, 'repecher-envoi');
    lancer.replaceChildren(objet);
    outils.attendre(250, () => choisirCase(objet, 2));
    // Lancer refusé : une nouvelle vague arrive, sinon la mer resterait immobile.
    if (!outils.essai(reussi ? 1 : 0, mot, reussi ? 'bon' : 'mauvais')) outils.attendre(PAUSE, vague);
  };
  // Au doigt dès l'appui, au clavier sur la touche : le délai d'un « clic » fausserait le moment.
  surEvenement(mer, 'pointerdown', toucher);
  surEvenement(mer, 'keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); toucher(); }
  });

  outils.attendre(400, vague);
  return {
    maj(suivante) {
      vue = suivante;
      outils.attendre(PAUSE, vague);
    },
    arreter() { phase = 'repos'; outils.annuler(); },
    reprendre() { outils.attendre(400, vague); mer.focus({ preventScroll: true }); },
  };
}

/** Sans mouvement : image fixe, flèche du courant et trois endroits placés dans le sens du courant. */
function surImage(zone, m, outils) {
  const gauche = m.disposition.courant === 'gauche';
  let fait = false;
  const boutons = [0, 1, 2].map((choix) => {
    const retenu = choix === 0 && m.disposition.marins > 0;
    const bouton = el('button', {
      type: 'button', class: `jeu-cible repecher-zone${retenu ? ' barree' : ''}`,
      clic: () => {
        if (fait) return;
        fait = outils.choisir(choix); // refusé : on peut choisir à nouveau
      },
    }, el('strong', {}, m.mots.zones[choix]), retenu ? el('small', {}, m.mots.retenu) : null);
    // Jamais `disabled="false"` : l'attribut suffit à désactiver.
    bouton.disabled = retenu;
    return bouton;
  });
  zone.append(el('div', { class: 'repecher-image' }, sprite('courant', 0, `repecher-courant${gauche ? ' vers-gauche' : ''}`),
    sprite('personne_vague', 1, 'repecher-fixe')),
  // « Derrière » d'abord dans le sens du courant : l'ordre s'inverse avec lui.
  el('div', { class: 'repecher-zones' }, gauche ? [...boutons].reverse() : boutons));
  return { maj() {}, arreter() {} };
}
