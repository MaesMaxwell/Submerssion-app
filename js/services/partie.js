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
import { creerStockage, CLES, ANCIENNES_CLES } from './stockage.js';

/** Graine d'une nouvelle partie. */
const graineAleatoire = () => Math.floor(Math.random() * 0x7fffffff);

const SANS_SAUVEGARDE = 'La partie ne pourra pas être enregistrée sur cet appareil.';
const PARTIE_PERDUE = 'La partie enregistrée est illisible : commencez-en une nouvelle.';

const profilValide = (p) => p?.version === 1 && Number.isFinite(p.xpTotal) && Number.isFinite(p.xpDisponible)
  && p.competences !== null && typeof p.competences === 'object';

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
  let remise = false; // des données d'avant la version 2 attendent d'être annoncées
  let remiseVue = false;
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
    // Illisible ou non, une ancienne clé présente suffit : on l'annonce une fois.
    remise = !remiseVue && ANCIENNES_CLES.some((c) => stockage.existe?.(c).data === true);
    const lu = stockage.lire(CLES.profil);
    if (lu.ok && lu.data !== null) {
      if (profilValide(lu.data)) profil = assainirProfil(lu.data);
      else logErreur('services.charger', 'profil ignoré', lu.data?.version ?? null);
    }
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
  }

  proteger('services.charger', () => { charger(); return ok(); });

  /** data : Vue de la partie en cours. */
  const vue = () => proteger('services.vue', () => (etat ? lire(etat, contenu) : sansPartie('services.vue')));

  const enCours = () => etat !== null && !etat.fin;

  /**
   * Joue les manches restantes d'un boss perdu, avec les gestes permis et au mieux :
   * mêmes prix et même issue qu'à la main. data : { etat }.
   */
  function conclure(depart) {
    if (depart.ecran.type !== 'epreuve' || !depart.boss?.perdu) {
      logErreur('services.conclure', 'rien à conclure', { ecran: depart.ecran.type });
      return echec('Rien à conclure ici.');
    }
    let courant = depart;
    for (let i = 0; i < 10 && courant.ecran.type === 'epreuve'; i += 1) {
      const v = lire(courant, contenu);
      if (!v.ok) return v;
      const [mieux] = v.data.ecran.epreuve.options.filter((o) => o.possible).sort((a, b) => b.mieux - a.mieux);
      const r = appliquer(courant, { type: 'TENTER', force: mieux?.force }, contenu);
      if (!r.ok) return r;
      courant = r.data.etat;
    }
    return { ok: true, error: null, data: { etat: courant } };
  }
  const api = {
    vue,
    /** data : ce qu'il faut pour le menu (partie en cours, réglages, textes, alerte). */
    accueil: () => proteger('services.accueil', () => ok({
      enCours: enCours(),
      resume: enCours() ? {
        jour: etat.jour, etape: etat.ilesAtteintes + 1, etapes: etat.ilesTotal,
      } : null,
      avertissementAccepte,
      remiseAZero: remise ? contenu.textes.remiseAZero : '',
      regles: [...contenu.textes.regles],
      avertissement: [...contenu.textes.avertissement],
      alerte,
    })),
    accepterAvertissement: () => proteger('services.accepterAvertissement', () => {
      avertissementAccepte = true;
      ecrire(CLES.reglages, { avertissement: true, remiseVue });
      return ok();
    }),
    /** Le message de remise à zéro est fermé : les anciennes données sont alors effacées. */
    acquitterRemise: () => proteger('services.acquitterRemise', () => {
      remise = false;
      remiseVue = true;
      // Noté dans les réglages : le message ne revient pas, même si l'effacement échoue.
      ecrire(CLES.reglages, { avertissement: avertissementAccepte, remiseVue: true });
      for (const c of ANCIENNES_CLES) stockage.effacer?.(c);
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
      // « Conclure » n'est pas un geste du moteur : il enchaîne les manches déjà perdues.
      if (action?.type === 'CONCLURE') {
        const r = conclure(etat);
        if (!r.ok) return r;
        etat = r.data.etat;
        etat.resultat = null; // la carte de fin dit tout
        enregistrer();
        return vue();
      }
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
    /** data : les savoirs du profil, avec ou sans partie. */
    savoirs: () => proteger('services.savoirs', () => lireSavoirs(etat?.profil ?? profil, contenu)),
    apprendre: (id) => proteger('services.apprendre', () => {
      const r = ameliorerProfil(etat?.profil ?? profil, id, contenu);
      if (!r.ok) return r;
      profil = r.data.profil;
      if (etat) etat.profil = structuredClone(profil);
      enregistrer();
      return ok();
    }),
    /** Remet les savoirs à zéro. */
    oublier: () => proteger('services.oublier', () => {
      profil = profilNeuf();
      if (etat) etat.profil = profilNeuf();
      enregistrer();
      return ok();
    }),
  };
  return { ok: true, error: null, data: api, ...api };
}
