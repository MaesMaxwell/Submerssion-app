/**
 * Lecture des fichiers son servis par le site (web/audio/) : la fiche, puis les fichiers.
 * Aucune fonction ne lève : chacune résout { ok, error, data }. Un son absent n'est pas
 * une panne (le jeu se joue muet) : il est signalé en avertissement, pas en erreur.
 *
 * web/audio/fiche.json : { "sons": [ entrée, … ] }, une entrée par déclencheur :
 *   declencheur  « mus_mer », « sfx_fouille »… (liste dans ui/son/choix.js)
 *   fichiers     noms relatifs à web/audio/ ; plusieurs = variations jouées à tour de rôle
 *   volume       0 à 1 (1 par défaut)
 *   boucle       musiques et ambiances bouclent par défaut ; les bruitages jamais
 *   debutBoucle, finBoucle   en secondes (le fichier entier par défaut)
 *   priorite     nombre : un bruitage ne coupe pas la parole à un plus prioritaire
 */
import { ok, echec } from '../commun/resultat.js';

const BASE = new URL('../../audio/', import.meta.url);
/** Un nom de fichier relatif, sans remontée ni adresse externe. */
const NOM = /^[\w-]+(\/[\w-]+)*\.(ogg|m4a|mp3|wav)$/i;

const avertir = (contexte, raison, data) => {
  console.warn(`${contexte} | ${raison} | data=${JSON.stringify(data) ?? 'null'}`);
  return echec('Son indisponible.');
};
const nombre = (v, defaut, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut);

/** Une entrée de fiche mise au propre, ou null si elle est inutilisable. */
function entree(e) {
  if (typeof e?.declencheur !== 'string' || !Array.isArray(e.fichiers)) return null;
  const fichiers = e.fichiers.filter((f) => typeof f === 'string' && NOM.test(f));
  if (!fichiers.length) return null;
  return {
    fichiers,
    volume: nombre(e.volume, 1, 0, 1),
    boucle: /^(mus|amb)_/.test(e.declencheur) && e.boucle !== false,
    debutBoucle: nombre(e.debutBoucle, 0, 0, 3600),
    finBoucle: nombre(e.finBoucle, 0, 0, 3600),
    priorite: nombre(e.priorite, 0, -100, 100),
  };
}

/** `chercher` remplace `fetch` pour les vérifications. */
export function creerSourceAudio({ base = BASE, chercher = globalThis.fetch?.bind(globalThis) } = {}) {
  async function lire(nom, decoder) {
    try {
      const r = await chercher(new URL(nom, base));
      if (!r.ok) return avertir('services.audio.lire', `fichier absent (${r.status})`, nom);
      return ok(await decoder(r));
    } catch (erreur) {
      console.warn('services.audio.lire | lecture impossible | data=', nom, erreur);
      return echec('Son indisponible.');
    }
  }

  return {
    /** data : { declencheur: entrée } ; les entrées abîmées sont écartées une par une. */
    async fiche() {
      const lue = await lire('fiche.json', (r) => r.json());
      if (!lue.ok) return lue;
      if (!Array.isArray(lue.data?.sons)) return avertir('services.audio.fiche', 'liste « sons » absente', null);
      const sons = {};
      for (const e of lue.data.sons) {
        const propre = entree(e);
        if (propre) sons[e.declencheur] = propre;
        else avertir('services.audio.fiche', 'entrée écartée', e);
      }
      return ok(sons);
    },
    /** data : le contenu brut (ArrayBuffer) d'un fichier de la fiche. */
    fichier: (nom) => (NOM.test(nom) ? lire(nom, (r) => r.arrayBuffer())
      : Promise.resolve(avertir('services.audio.fichier', 'nom refusé', nom))),
  };
}
