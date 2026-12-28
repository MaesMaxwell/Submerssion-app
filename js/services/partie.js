/**
 * Couche service entre l'interface et le moteur. Détient la partie et le profil,
 * et les enregistre après chaque action réussie.
 */
import { ok, echec } from '../commun/resultat.js';
import { logErreur } from '../commun/journal.js';
import {
  creerPartie, appliquer, lire, ameliorerProfil, lireSavoirs, verifierSauvegarde, resumer,
} from '../moteur/index.js';
import { profilNeuf, assainirProfil } from '../moteur/competences.js';
import { DEPART } from '../moteur/constantes.js';
import {
  creerStockage, CLES, ANCIENNES_CLES, CLE_PARTIE_V2, CLE_PARTIE_V3, ARRET_VERSION,
} from './stockage.js';

/** Graine d'une nouvelle partie. */
const graineAleatoire = () => Math.floor(Math.random() * 0x7fffffff);

const SANS_SAUVEGARDE = 'La partie ne pourra pas être enregistrée sur cet appareil.';
const PARTIE_PERDUE = 'La partie enregistrée est illisible : commencez-en une nouvelle.';

const profilValide = (p) => p?.version === 1 && Number.isFinite(p.xpTotal) && Number.isFinite(p.xpDisponible);

/** Lignes d'une nuit sans histoire : le repas était annoncé, le reste se lit dans le bandeau. */
const ROUTINE = /^(Le repas du soir|Réserves )/;

/** Vrai si le bilan du matin n'apprend rien : ni mort, ni nouveauté, ni événement. */
const nuitSansNouvelle = (e) => e.ecran.type === 'bilanNuit' && !e.ecran.nouveautes?.length
  && !e.ecran.bilan?.morts.length && !e.ecran.bilan?.arrivants.length
  && e.ecran.lignes.every((l) => ROUTINE.test(l.texte));

/**
 * Crée le service. Renvoie { ok, error, data } où `data` porte les fonctions,
 * aussi accessibles directement sur le résultat. `graine` fixe la partie et `stockage` remplace le navigateur (tests). */
export function creerService(contenu, options) {
  const graine = options?.graine;
  const stockage = options?.stockage ?? creerStockage();
  let etat = null;
  let profil = profilNeuf();
  let avertissementAccepte = false;
  let arretVersion = 0; // dernière version dont l'arrêt a été annoncé
  let son = { musique: true, bruitages: true }; // réglages du son (PLAN_V6 § 8)
  let miniJeux = 'jouer'; // ou 'passer' : le résultat moyen est donné sans ouvrir le jeu
  let remise = false; // des données d'avant la version 2 attendent d'être annoncées
  let remiseVue = false;
  let arretee = false; // une partie d'avant la mise à jour attend d'être annoncée
  let alerte = '';

  const proteger = (contexte, travail) => {
    try {
      return travail();
    } catch (erreur) {
      logErreur(contexte, 'erreur interne', null, erreur);
      return echec('Une erreur interne est survenue.');
    }
  };

  const sansPartie = (contexte) => {
    logErreur(contexte, 'aucune partie en cours');
    return echec('Aucune partie en cours.');
  };

  /** Une partie réellement écrite remplace l'ancienne alerte. */
  const ecrire = (cle, valeur) => {
    if (!stockage.ecrire(cle, valeur).ok) alerte = SANS_SAUVEGARDE;
    else if (cle === CLES.partie) alerte = '';
  };

  /** La partie fait foi pour le profil pendant qu'on joue. */
  const enregistrer = () => {
    if (etat) {
      profil = structuredClone(etat.profil);
      ecrire(CLES.partie, etat);
    }
    ecrire(CLES.profil, profil);
  };

  /** Reprise au démarrage. Le profil est lu à part : une partie abîmée ne le fait pas perdre. */
  function charger() {
    // Stockage plein ou interdit : on prévient, mais on tente quand même de lire.
    // Hors navigateur il n'y a rien à reprendre.
    const ecrivable = stockage.disponible().ok;
    if (!ecrivable && globalThis.window) alerte = SANS_SAUVEGARDE;
    const reglages = stockage.lire(CLES.reglages);
    avertissementAccepte = reglages.data?.avertissement === true;
    remiseVue = reglages.data?.remiseVue === true;
    arretVersion = Number(reglages.data?.arretVersion) || 0;
    // Absents (réglages d'avant le son) ou abîmés : le son est activé.
    son = { musique: reglages.data?.musique !== false, bruitages: reglages.data?.bruitages !== false };
    // Illisible ou non, une ancienne clé présente suffit : on l'annonce une fois.
    remise = !remiseVue && ANCIENNES_CLES.some((c) => stockage.existe?.(c).data === true);
    // Absent ou abîmé : on joue.
    miniJeux = reglages.data?.miniJeux === 'passer' ? 'passer' : 'jouer';
    const lu = stockage.lire(CLES.profil);
    if (lu.ok && lu.data !== null) {
      if (profilValide(lu.data)) profil = assainirProfil(lu.data);
      else logErreur('services.charger', 'profil ignoré', lu.data?.version ?? null);
    }
    proteger('services.charger.ancienne', () => { lireAncienne(reglages); return ok(); });
    const partie = stockage.lire(CLES.partie);
    if (partie.ok && partie.data === null) return;
    // Aucun accès du tout : rien ne dit qu'une partie existe.
    if (!partie.ok && !ecrivable) return;
    const saine = partie.ok ? verifierSauvegarde(partie.data, contenu) : partie;
    if (!saine.ok) {
      logErreur('services.charger', 'partie enregistrée ignorée', saine.error);
      alerte = PARTIE_PERDUE;
      return;
    }
    etat = saine.data.etat;
    reprendreJeu();
  }

  /**
   * Page rechargée en plein mini-jeu : le jeu ne se rouvre pas. Les essais faits comptent (Moyen au plus) ;
   * un jeu déjà fini garde son résultat.
   */
  function reprendreJeu() {
    if (etat.ecran.type !== 'miniJeu' || !etat.miniJeu) return;
    conclureSansJouer({ type: etat.miniJeu.issue === null ? 'MINI_INTERROMPU' : 'MINI_CONCLURE' });
    enregistrer();
  }

  /** Conclut le mini-jeu ouvert par `action` et pose la carte de résultat. Un échec laisse le jeu ouvert. */
  function conclureSansJouer(action) {
    const avant = etat;
    const r = appliquer(etat, action, contenu);
    if (!r.ok) return;
    etat = r.data.etat;
    const resume = resumer(avant, etat, action, r.data.evenements, contenu, { jalon: r.data.jalon });
    etat.resultat = resume.ok ? resume.data : null;
  }

  /**
   * Parties d'avant la mise à jour (clés v2 et v3) : arrêtées avec un message, le profil est gardé.
   * Qui a vu le message précédent (`arretVu`) le revoit pour sa partie v3 ; son reste v2 s'efface sans bruit.
   */
  function lireAncienne(reglages) {
    if (reglages.data?.arretVu === true && stockage.existe?.(CLE_PARTIE_V2).data) stockage.effacer?.(CLE_PARTIE_V2);
    // La plus récente d'abord : c'est son profil qu'on reprend.
    for (const cle of [CLE_PARTIE_V3, CLE_PARTIE_V2]) {
      if (!stockage.existe?.(cle).data) continue;
      const ancienne = stockage.lire(cle);
      // Le profil vit aussi dans la partie : on le reprend si sa propre clé manque.
      const dedans = ancienne.data?.profil;
      if (stockage.lire(CLES.profil).data === null && profilValide(dedans)) {
        profil = assainirProfil(dedans);
        ecrire(CLES.profil, profil);
      }
      // Une partie finie, ou déjà annoncée, disparaît sans rien dire ; illisible, elle compte comme en cours.
      if (arretVersion >= ARRET_VERSION || ancienne.data?.fin) stockage.effacer?.(cle);
      else arretee = true;
    }
  }

  proteger('services.charger', () => { charger(); return ok(); });

  /** data : Vue de la partie en cours. */
  const vue = () => proteger('services.vue', () => (etat ? lire(etat, contenu) : sansPartie('services.vue')));

  const enCours = () => etat !== null && !etat.fin;
  const reglagesLus = () => ({ avertissement: avertissementAccepte, remiseVue, arretVersion, ...son, miniJeux });

  const api = {
    vue,
    /** data : ce qu'il faut pour le menu (partie en cours, réglages, textes, alerte). */
    accueil: () => proteger('services.accueil', () => ok({
      enCours: enCours(),
      resume: enCours() ? {
        jour: etat.jour, etape: etat.ilesAtteintes + 1, etapes: etat.ilesTotal,
      } : null,
      avertissementAccepte,
      son: { ...son },
      miniJeux,
      remiseAZero: remise ? contenu.textes.remiseAZero : '',
      majArbres: (etat?.profil ?? profil).majArbres ? contenu.textes.majArbres : '',
      partieArretee: arretee ? contenu.textes.partieArretee : '',
      // « {jours} » reste une variable : un bonus peut en ajouter.
      regles: [...contenu.textes.regles, ...(contenu.textes.aideEnPlus ?? [])].map((r) => ({ ...r, texte: r.texte.replace('{jours}', etat && !etat.fin ? etat.joursTotal : DEPART.jours) })),
      avertissement: [...contenu.textes.avertissement],
      alerte,
    })),
    accepterAvertissement: () => proteger('services.accepterAvertissement', () => {
      avertissementAccepte = true;
      ecrire(CLES.reglages, { ...reglagesLus(), avertissement: true });
      return ok();
    }),
    /** Coupe ou rétablit `musique` ou `bruitages` ; data : les deux réglages. */
    reglerSon: (cle, actif) => proteger('services.reglerSon', () => {
      if (!Object.hasOwn(son, cle) || typeof actif !== 'boolean') {
        logErreur('services.reglerSon', 'réglage inconnu', { cle, actif });
        return echec('Réglage inconnu.');
      }
      son = { ...son, [cle]: actif };
      ecrire(CLES.reglages, reglagesLus());
      return ok({ ...son });
    }),
    /** `jouer` ou `passer` les mini-jeux ; data : le réglage. */
    reglerMiniJeux: (valeur) => proteger('services.reglerMiniJeux', () => {
      if (!['jouer', 'passer'].includes(valeur)) {
        logErreur('services.reglerMiniJeux', 'réglage inconnu', valeur);
        return echec('Réglage inconnu.');
      }
      miniJeux = valeur;
      ecrire(CLES.reglages, reglagesLus());
      return ok(miniJeux);
    }),
    /** Le message de remise à zéro est fermé : les anciennes données sont alors effacées. */
    acquitterRemise: () => proteger('services.acquitterRemise', () => {
      remise = false;
      remiseVue = true;
      // Noté dans les réglages : le message ne revient pas, même si l'effacement échoue.
      ecrire(CLES.reglages, reglagesLus());
      for (const c of ANCIENNES_CLES) stockage.effacer?.(c);
      return ok();
    }),
    /** Le message « partie arrêtée » est fermé : l'ancienne partie est effacée. */
    acquitterArret: () => proteger('services.acquitterArret', () => {
      arretee = false;
      arretVersion = ARRET_VERSION;
      ecrire(CLES.reglages, reglagesLus());
      for (const cle of [CLE_PARTIE_V2, CLE_PARTIE_V3]) stockage.effacer?.(cle);
      return ok();
    }),
    /** Le message « les bonus sont devenus des compétences » est fermé. */
    acquitterArbres: () => proteger('services.acquitterArbres', () => {
      profil.majArbres = false;
      if (etat) etat.profil.majArbres = false;
      enregistrer();
      return ok();
    }),
    /** Démarre une partie (l'ancienne est remplacée) et renvoie sa vue. */
    commencer: () => proteger('services.commencer', () => {
      const r = creerPartie({ graine: graine ?? graineAleatoire(), profil, contenu });
      if (!r.ok) return r;
      etat = r.data.etat;
      // L'ancienne partie n'est qu'écrasée : si l'écriture échoue, elle reste reprenable.
      enregistrer();
      return vue();
    }),
    /**
     * Applique une action ; une action refusée laisse la partie intacte. Le résultat du
     * choix est enregistré avec la partie jusqu'à ce qu'il soit jeté. `resultat: false`
     * (geste fait depuis un panneau) laisse le résultat en attente tel quel.
     */
    envoyer: (action, options) => proteger('services.envoyer', () => {
      if (!etat) return sansPartie('services.envoyer');
      const avant = etat;
      const r = appliquer(etat, action, contenu);
      if (!r.ok) return r;
      etat = r.data.etat;
      let lignes = r.data.evenements;
      let { jalon } = r.data;
      let nuitCalme = false;
      if (nuitSansNouvelle(etat)) {
        const suite = appliquer(etat, { type: 'CONTINUER' }, contenu);
        if (suite.ok) {
          etat = suite.data.etat;
          if (!jalon && suite.data.jalon) jalon = { ...suite.data.jalon, lignes: lignes.length + suite.data.jalon.lignes };
          lignes = [...lignes, ...suite.data.evenements];
          nuitCalme = true;
        }
      }
      if (options?.resultat !== false) {
        // Sans résumé, la partie continue : seule la carte de résultat manque.
        const resume = resumer(avant, etat, action, lignes, contenu, { nuitCalme, jalon });
        etat.resultat = resume.ok ? resume.data : null;
      }
      // Réglage « toujours passer » : le jeu ne s'ouvre pas, la carte du résultat moyen s'affiche.
      if (miniJeux === 'passer' && etat.ecran.type === 'miniJeu') conclureSansJouer({ type: 'MINI_PASSER' });
      enregistrer();
      return vue();
    }),
    /** La carte de résultat a été jetée. */
    jeterResultat: () => proteger('services.jeterResultat', () => {
      if (!etat) return sansPartie('services.jeterResultat');
      etat.resultat = null;
      enregistrer();
      return vue();
    }),
    /** data : les arbres de compétences du profil, avec ou sans partie. */
    savoirs: () => proteger('services.savoirs', () => lireSavoirs(etat?.profil ?? profil, contenu)),
    apprendre: (id) => proteger('services.apprendre', () => {
      const r = ameliorerProfil(etat?.profil ?? profil, id, contenu);
      if (!r.ok) return r;
      profil = r.data.profil;
      if (etat) etat.profil = structuredClone(profil);
      enregistrer();
      return ok();
    }),
    /** Remet les compétences et les points à zéro. */
    oublier: () => proteger('services.oublier', () => {
      profil = profilNeuf();
      if (etat) etat.profil = profilNeuf();
      enregistrer();
      return ok();
    }),
  };
  return { ok: true, error: null, data: api, ...api };
}
