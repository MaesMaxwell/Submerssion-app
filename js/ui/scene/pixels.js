/**
 * Les images en pixel art : échelle entière, préchargement et disponibilité.
 * Une image absente ou abîmée laisse la place au dessin SVG, avec une ligne de log.
 * Aucune adresse n'est demandée en dehors de la table web/js/contenu/images.js.
 */
import { images } from '../../contenu/images.js';
import { logErreur } from '../../commun/journal.js';

const etats = new Map(); // clé -> 'attente' | 'prete' | 'ratee'
const attentes = new Map(); // clé -> promesse en cours
const abonnes = [];
const DELAI_MS = 2500; // au-delà, le jeu démarre en SVG et basculera plus tard

const densite = () => globalThis.devicePixelRatio || 1;

/** Taille CSS d'un pixel d'art : 2 environ, toujours un nombre entier de pixels d'écran. */
export const unite = () => Math.max(1, Math.round(2 * densite())) / densite();

/** La même chose pour les petites images (icônes, portraits de liste) : 1 environ. */
export const petiteUnite = () => Math.max(1, Math.round(densite())) / densite();

/** L'entrée de la table si l'image est chargée, sinon null (clé inconnue comprise). */
export const image = (cle) => (etats.get(cle) === 'prete' ? images[cle] : null);

/** Toutes les clés sont-elles chargées ? */
export const pretes = (cles) => cles.every((c) => etats.get(c) === 'prete');

function chargerUne(cle) {
  if (etats.get(cle) === 'prete' || etats.get(cle) === 'ratee' || !images[cle]) return Promise.resolve();
  if (attentes.has(cle)) return attentes.get(cle);
  etats.set(cle, 'attente');
  const promesse = new Promise((fini) => {
    const rate = (raison) => {
      etats.set(cle, 'ratee');
      logErreur('ui.pixels', raison, images[cle].src);
      fini();
    };
    try {
      const essai = new Image();
      essai.onload = () => {
        if (essai.naturalWidth !== images[cle].l * images[cle].n) { rate('image abîmée'); return; }
        etats.set(cle, 'prete');
        fini();
      };
      essai.onerror = () => rate('image non chargée');
      essai.src = images[cle].src;
    } catch (erreur) {
      logErreur('ui.pixels', 'chargement impossible', images[cle].src, erreur);
      etats.set(cle, 'ratee');
      fini();
    }
  }).finally(() => attentes.delete(cle));
  attentes.set(cle, promesse);
  return promesse;
}

/** Prévient quand un lot d'images arrive après le démarrage (la scène se redessine). */
export const quandCharge = (action) => abonnes.push(action);

const prevenir = () => {
  for (const action of abonnes) {
    try { action(); } catch (erreur) { logErreur('ui.pixels', 'mise à jour impossible', null, erreur); }
  }
};

/** Ce dont le premier écran a besoin : interface, décors, radeau et équipage. */
const PREMIER = /^(ui|icones)\/|^scene\/(petit_matin|fin_apres_midi|tempete|nuit|radeau|persos|effets)\//;

/**
 * Charge d'abord le premier écran, puis le reste en arrière-plan. Ne rejette jamais
 * et ne retarde pas le démarrage de plus de `DELAI_MS`.
 */
export async function precharger() {
  try {
    const cles = Object.keys(images);
    const premier = Promise.all(cles.filter((c) => PREMIER.test(c)).map(chargerUne));
    let tard = false;
    let minuteur = 0;
    await Promise.race([premier, new Promise((fini) => { minuteur = setTimeout(() => { tard = true; fini(); }, DELAI_MS); })]);
    clearTimeout(minuteur);
    premier.then(() => {
      if (tard) prevenir();
      return Promise.all(cles.map(chargerUne));
    }).catch((erreur) => logErreur('ui.pixels', 'préchargement interrompu', null, erreur));
  } catch (erreur) {
    logErreur('ui.pixels', 'préchargement impossible', null, erreur);
  }
}

const HABITS = ['carte', 'plaque', 'bouton', 'bouton_appuye', 'bouton_bloque', 'titre'];

/**
 * Pose sur la page les variables lues par pixel.css : taille du pixel d'art et cadres.
 * La classe « px-ui » n'est mise que si tous les cadres sont là.
 */
export function habiller(racine = globalThis.document?.documentElement) {
  try {
    if (!racine) return;
    racine.style.setProperty('--p-art', `${unite()}px`);
    racine.style.setProperty('--p-un', `${petiteUnite()}px`);
    // Titre : trois quarts de la grande échelle, toujours en pixels d'écran entiers.
    racine.style.setProperty('--p-titre', `${Math.max(1, Math.floor(1.5 * densite())) / densite()}px`);
    const complet = pretes(HABITS.map((n) => `ui/${n}`));
    racine.classList.toggle('px-ui', complet);
    if (!complet) return;
    // Adresse absolue : une url() relative dans une variable se résoudrait depuis la feuille de style.
    for (const n of HABITS) {
      racine.style.setProperty(`--ui-${n.replace('_', '-')}`, `url('${new URL(images[`ui/${n}`].src, globalThis.document.baseURI).href}')`);
    }
  } catch (erreur) {
    logErreur('ui.pixels', 'habillage impossible', null, erreur);
  }
}

/** `style` d'un élément qui montre l'image en fond, à la taille d'une case. */
export function fond(cle) {
  const i = image(cle);
  return i ? `--l:${i.l};--h:${i.h};--n:${i.n};--ax:${i.ax};--ay:${i.ay};background-image:url('${i.src}')` : '';
}
