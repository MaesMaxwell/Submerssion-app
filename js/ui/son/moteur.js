/**
 * Le lecteur de sons (PLAN_V6 § F) : il joue les fichiers décrits par la fiche, sans rien
 * composer. Un son absent de la fiche, ou un fichier manquant, donne du silence.
 *
 *   musique -> filtre de l'eau -> volume musique   \
 *   ambiance + bruitages --------> volume bruits    > sortie
 */
import { ok, echec } from '../../commun/resultat.js';
import { logErreur } from '../../commun/journal.js';
import { AMBIANCES, BRUITAGES } from './choix.js';

/** Durées de fondu, en secondes. */
const FONDU = 0.9;
/**
 * Musiques gardées décodées (la courante comprise). Une minute mono pèse environ 11 Mo à
 * 48 kHz : avec des dizaines de thèmes, tout garder saturerait un téléphone.
 */
const MUSIQUES_GARDEES = 3;

/** Coupure du filtre de la musique : claire au départ, sourde quand l'eau a tout pris. */
export const coupure = (eau) => 16000 * (750 / 16000) ** Math.min(1, Math.max(0, Number(eau) || 0));

/**
 * `source` : la couche service ({ fiche, fichier }). data : { charger, appliquer, regler,
 * effet, etat, arreter }. Toutes renvoient { ok, error, data } ; `charger` une promesse.
 */
export function creerMoteur(ctx, source) {
  const protege = (contexte, travail) => {
    try {
      return ok(travail() ?? null);
    } catch (erreur) {
      logErreur(contexte, 'son impossible', null, erreur);
      return echec('Son impossible.');
    }
  };

  try {
    const gain = (valeur, sortie) => {
      const g = ctx.createGain();
      g.gain.value = valeur;
      g.connect(sortie);
      return g;
    };
    const volumeMusique = gain(1, ctx.destination);
    const volumeBruits = gain(1, ctx.destination);
    // Certaines sorties audio tournent à basse fréquence : le filtre ne la dépasse pas.
    const filtreA = (niveau) => Math.min(coupure(niveau), ctx.sampleRate / 2);
    const eau = ctx.createBiquadFilter();
    eau.type = 'lowpass';
    eau.frequency.value = filtreA(0);
    eau.Q.value = 0.3;
    eau.connect(volumeMusique);

    let sons = {}; // fiche : déclencheur -> entrée
    let scene = null;
    let choix = { musique: true, bruitages: true };
    const tampons = new Map(); // fichier -> promesse d'AudioBuffer (ou null : manquant)
    const tours = new Map(); // déclencheur -> prochaine variation
    const boucles = new Map(); // déclencheur -> { gain, source }
    let dernier = null; // bruitage en cours : { priorite, fin }
    let recentes = []; // fichiers de musique décodés, du plus ancien au plus récent
    const reprises = new Map(); // musique -> seconde où elle s'est arrêtée
    let fini = false;

    /** Décode un fichier une seule fois ; null s'il manque ou s'il est illisible. */
    function tampon(nom) {
      if (!tampons.has(nom)) {
        tampons.set(nom, source.fichier(nom)
          .then((r) => (r.ok ? ctx.decodeAudioData(r.data) : null))
          .catch((erreur) => {
            console.warn(`ui.son.tampon | fichier illisible | data=${nom}`, erreur);
            return null;
          }));
      }
      return tampons.get(nom);
    }

    /** Note que la musique `nom` sert, et oublie les plus anciennes au-delà de la limite. */
    function retenir(nom) {
      recentes = [...recentes.filter((n) => n !== nom), nom];
      while (recentes.length > MUSIQUES_GARDEES) tampons.delete(recentes.shift());
    }

    /** La variation suivante d'un déclencheur. */
    function variation(id) {
      const n = tours.get(id) ?? 0;
      tours.set(id, n + 1);
      return sons[id].fichiers[n % sons[id].fichiers.length];
    }

    /** Une lecture de `buffer` au volume `volume` (fondu d'entrée si `fondu`). */
    function lecture(buffer, sortie, volume, fondu, t) {
      const g = gain(0, sortie);
      g.gain.setValueAtTime(fondu ? 0 : volume, t);
      if (fondu) g.gain.linearRampToValueAtTime(volume, t + fondu);
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.connect(g);
      return { gain: g, source: s };
    }

    /** Où en est la boucle `b` à l'instant `t`, en secondes dans son fichier. */
    function position(b, t) {
      const { loop, loopStart, loopEnd, buffer } = b.source;
      const lu = b.depuis + Math.max(0, t - b.debut);
      const fin = loopEnd > loopStart ? loopEnd : buffer.duration;
      if (lu < fin) return lu;
      return loop ? loopStart + ((lu - loopStart) % (fin - loopStart)) : 0;
    }

    function eteindre(id) {
      const b = boucles.get(id);
      if (!b) return;
      boucles.delete(id);
      if (!b.source) return; // pas encore chargée : elle sera ignorée à l'arrivée
      const t = ctx.currentTime;
      // Seules les musiques reprennent ; une ambiance n'a pas de début qu'on reconnaisse.
      if (id.startsWith('mus_')) reprises.set(id, position(b, t));
      b.gain.gain.cancelScheduledValues(t);
      b.gain.gain.setValueAtTime(b.gain.gain.value, t);
      b.gain.gain.linearRampToValueAtTime(0, t + FONDU);
      b.source.onended = () => b.gain.disconnect();
      b.source.stop(t + FONDU);
    }

    /** Met la boucle `id` au niveau voulu (0 : éteinte), en la chargeant au besoin. */
    function boucle(id, niveau, sortie) {
      const son = sons[id];
      if (!son || niveau <= 0) return eteindre(id);
      const volume = son.volume * Math.min(1, niveau);
      const en = boucles.get(id);
      if (en) {
        en.volume = volume;
        en.gain?.gain.setTargetAtTime(volume, ctx.currentTime, 0.5);
        return undefined;
      }
      const neuve = { volume, gain: null, source: null };
      boucles.set(id, neuve);
      const nom = variation(id);
      if (id.startsWith('mus_')) retenir(nom);
      tampon(nom).then((buffer) => {
        // La scène a pu changer pendant le chargement.
        if (!buffer || fini || boucles.get(id) !== neuve) return;
        const l = lecture(buffer, sortie, neuve.volume, FONDU, ctx.currentTime);
        l.source.loop = son.boucle;
        l.source.loopStart = son.debutBoucle;
        l.source.loopEnd = son.finBoucle;
        const depuis = reprises.get(id) ?? 0;
        l.source.start(0, depuis);
        Object.assign(neuve, l, { depuis, debut: ctx.currentTime });
      }).catch((erreur) => logErreur('ui.son.boucle', 'lecture impossible', id, erreur));
      return undefined;
    }

    /** Accorde les boucles et le filtre à la scène et aux réglages. */
    function accorder() {
      // La première musique de la liste que la fiche connaît ; les autres se taisent.
      const voulue = choix.musique && scene?.musique
        ? [scene.musique, ...(scene.secours ?? [])].find((id) => sons[id]) : undefined;
      for (const id of [...boucles.keys()]) if (id.startsWith('mus_') && id !== voulue) eteindre(id);
      if (voulue) boucle(voulue, 1, eau);
      for (const id of AMBIANCES) boucle(id, choix.bruitages ? scene?.[id] ?? 0 : 0, volumeBruits);
    }

    return ok({
      /** Lit la fiche puis charge les bruitages d'avance ; résout même sans fiche. */
      async charger() {
        try {
          const r = await source.fiche();
          if (!r.ok || fini) return r;
          sons = r.data;
          for (const id of BRUITAGES) sons[id]?.fichiers.forEach(tampon);
          accorder();
          return ok();
        } catch (erreur) {
          logErreur('ui.son.charger', 'sons non chargés', null, erreur);
          return echec('Son impossible.');
        }
      },
      /** `nouvelle` : { musique, eau, amb_… } (voir choix.js). */
      appliquer: (nouvelle) => protege('ui.son.appliquer', () => {
        scene = nouvelle;
        eau.frequency.setTargetAtTime(filtreA(scene?.eau), ctx.currentTime, 0.8);
        accorder();
      }),
      regler: (reglages) => protege('ui.son.regler', () => {
        choix = { musique: reglages?.musique !== false, bruitages: reglages?.bruitages !== false };
        volumeMusique.gain.setTargetAtTime(choix.musique ? 1 : 0, ctx.currentTime, 0.05);
        volumeBruits.gain.setTargetAtTime(choix.bruitages ? 1 : 0, ctx.currentTime, 0.05);
        accorder();
      }),
      /** Joue un bruitage, s'il est dans la fiche et déjà chargé (jamais en retard). */
      effet: (id) => {
        const son = sons[id];
        if (!son) return ok();
        const nom = variation(id);
        const demande = ctx.currentTime;
        tampon(nom).then((buffer) => {
          if (!buffer || fini || !choix.bruitages || ctx.currentTime - demande > 0.25) return;
          if (dernier && ctx.currentTime < dernier.fin && dernier.priorite > son.priorite) return;
          const l = lecture(buffer, volumeBruits, son.volume, 0, ctx.currentTime);
          l.source.onended = () => l.gain.disconnect();
          l.source.start();
          dernier = { priorite: son.priorite, fin: ctx.currentTime + buffer.duration };
        }).catch((erreur) => logErreur('ui.son.effet', 'bruitage impossible', id, erreur));
        return ok();
      },
      /** data : les boucles qui jouent et leur volume visé (vérifications). */
      etat: () => protege('ui.son.moteur.etat', () => ({
        sons: Object.keys(sons), decodes: tampons.size, musiquesGardees: [...recentes], boucles: Object.fromEntries([...boucles].filter(([, b]) => b.source).map(([id, b]) => [id, b.volume])),
      })),
      arreter: () => protege('ui.son.arreter', () => {
        fini = true;
        for (const id of [...boucles.keys()]) eteindre(id);
      }),
    });
  } catch (erreur) {
    logErreur('ui.son.creerMoteur', 'mélange impossible', null, erreur);
    return echec('Son impossible.');
  }
}
