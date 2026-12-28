/**
 * Traduit la vue du moteur en cartes (design/specs/05-cartes.md § 3).
 * `local` garde l'avancement des piles (règles, soins, sacrifices) : il n'est pas
 * sauvegardé, une reprise recommence la pile à sa première carte.
 */
import { el } from '../dom.js';
import { portrait, visage } from '../dessins/personnages.js';
import { fond } from '../scene/pixels.js';
import { logo } from '../composants/arbre.js';
import { planches } from '../composants/hud.js';

const liste = new Intl.ListFormat('fr');
const NOMS = { vivres: 'rations', equipage: 'à bord', moral: 'moral', inaptes: 'à soigner', outils: 'outils' };
const GRAVITE = { danger: 2, juste: 1, ok: 0 };

/** Des gens à soigner et rien pour le faire : dit en une ligne. */
const sansRemede = (e) => (e.aSoigner && !e.aSoigner.bouton ? `${e.aSoigner.texte.split(',')[0]}, aucun médicament.` : '');

export const pileNeuve = () => ({ chef: null, regle: null, page: 0, ignores: new Set(), sacrifies: 0, confirmation: false });

/** Effet en quelques mots pour tenir sur un bord de carte. */
const court = (texte) => texte
  .replace(/ \([^)]*\)$/, '')
  .replace(/^des (.+) en plus$/, '+ $1').replace(/^des (.+) en moins$/, '− $1')
  .replace(/^des personnes en plus$/, '+ du monde')
  .replace(/^(.+) personnes? en plus à bord$/, '+$1 à bord')
  .replace(/^moral en hausse$/, '+ moral').replace(/^moral en baisse$/, '− moral')
  .replace(/^acte inhumain : .*/, 'inhumain : moral en chute')
  .replace(/^risque de maladie en hausse$/, 'risque de maladie');
const chance = (c) => (c ? `${c.replace(/ chances? sur /, ' sur ')} : ` : '');

/**
 * Couleur du voile d'après les conséquences : vert si le choix apporte plus qu'il
 * ne coûte, rouge s'il coûte plus, gris si c'est partagé ou inconnu.
 */
function ton(a) {
  if (!a || a.inconnu) return 'gris';
  if (a.sur.some((e) => e.icone === 'danger')) return 'non'; // acte inhumain
  const contient = (liste, t) => liste.some((e) => e.ton === t);
  const score = a.sur.filter((e) => e.ton === 'bon').length - a.sur.filter((e) => e.ton === 'mauvais').length
    + a.risques.reduce((s, r) => s + (contient(r.effets, 'bon') ? 0.5 : 0) - (contient(r.effets, 'mauvais') ? 0.5 : 0), 0);
  return score > 0 ? 'oui' : score < 0 ? 'non' : 'gris';
}

/** Prix sûr puis risques d'une action : tout est lisible avant de choisir. */
function prix(a) {
  if (a.inconnu) return [{ texte: 'effet inconnu', ton: 'mauvais' }];
  return [
    // La destination figure déjà sur l'étiquette « Cap ».
    ...a.sur.filter((e) => e.icone !== 'refuge').map((e) => ({ texte: court(e.texte), ton: e.ton })),
    a.duree ? { texte: a.duree.replace('environ ', '≈ ') } : null,
    ...a.risques.map((r) => ({ texte: `⚠ ${chance(r.chance)}${r.effets.map((e) => court(e.texte)).join(', ')}`, ton: 'mauvais' })),
    // Le carnet : ces chiffres sont là parce que l'option a déjà été essayée.
    a.connu ? { texte: '✎ déjà essayé' } : null,
  ].filter(Boolean);
}

/** Avertissement en toutes lettres, ou rien. */
const danger = (texte) => (texte ? el('p', { class: 'danger-mer' }, texte) : null);
const lien = (texte, clic) => el('button', { type: 'button', class: 'lien', clic }, texte);
const liens = (...l) => (l.filter(Boolean).length ? el('div', { class: 'liens' }, l.filter(Boolean)) : null);

/** Un guillemet ne part jamais seul à la ligne. */
const insecables = (t) => t.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');

/** Ligne la plus parlante : la mauvaise nouvelle d'abord. */
const saillante = (lignes) => insecables((lignes.find((l) => l.ton === 'mauvais') ?? lignes.find((l) => l.ton === 'bon') ?? lignes[0])?.texte ?? '');

/** Avant → après ; les vivres perdus sont dits même si le total monte. */
const puces = (changements, pertes = 0) => [
  ...changements.filter((c) => c.avant !== c.apres).map((c) => ({
    texte: `${NOMS[c.cle]} ${c.avant} → ${c.apres}`,
    ton: (c.cle === 'inaptes' ? c.apres < c.avant : c.apres > c.avant) ? 'bon' : 'mauvais',
  })),
  ...(pertes ? [{ texte: `dont ${pertes} ration${pertes > 1 ? 's' : ''} perdue${pertes > 1 ? 's' : ''}`, ton: 'mauvais' }] : []),
];

/**
 * « Juste avant : … », tiré de la carte de résultat de `avant` pour accompagner la
 * carte suivante de `vue`. Vide sur une carte grave, devant un autre résultat, ou
 * sans résultat. N'est pas sauvegardé : un rechargement l'oublie.
 */
export function justeAvant(avant, vue) {
  const r = avant?.resultat;
  const suite = vue?.resultat;
  if (!r || r.note || r.grave || avant.ecran.grave || vue.ecran.grave || vue.ecran.morts?.length || (suite && !suite.note)) return '';
  // Les jours qui passent se lisent déjà dans le bandeau.
  const faits = [...r.changements, ...(r.ensuite ?? [])].filter((c) => c.nom !== 'Jours restants').slice(0, 2)
    .map((c) => `${c.nom.toLowerCase()} ${c.avant} → ${c.apres}`);
  // « Passer la nuit » et les autres boutons pour avancer n'apprennent rien : on garde les valeurs.
  if (['Passer la nuit', 'Monter le camp', 'Reprendre la traversée', 'Commencer la journée', 'Continuer'].includes(r.choix)) {
    return faits.length ? `Juste avant : ${faits.join(', ')}` : '';
  }
  return `Juste avant : ${r.choix}${faits.length ? ` (${faits.join(', ')})` : ''}`;
}

/** Contenu d'une carte de résultat : valeurs avant → après, causes, morts, recrues. */
const valeurs = (liste) => (liste.length ? el('ul', { class: 'valeurs' }, liste.map((c) => el('li', { class: c.bon ? 'bon' : 'mauvais' },
  el('span', {}, c.nom), el('b', {}, `${c.avant} → ${c.apres}`)))) : null);
const rubrique = (titre) => el('p', { class: 'rubrique' }, titre);
/** En tête du bilan : les bonus de groupe qui changent. */
const annonces = (r) => (r.tablees ?? []).map((t) => el('p', { class: `tablee-change ${t.ton}` }, t.texte));
/** « repas −3 rations » (et ce qui est entré ou sorti par ailleurs) : la dépense se voit toujours. */
const direRepas = (r) => {
  if (r?.repas === undefined) return '';
  const n = (k) => `${k} ration${k > 1 ? 's' : ''}`;
  const mot = r.autres > 0 ? 'trouvé' : r.soir ? 'activité' : 'perdu';
  const autres = r.autres ? `, ${mot} ${r.autres > 0 ? '+' : '−'}${n(Math.abs(r.autres))}` : '';
  return `${r.repas ? `Repas du soir : −${n(r.repas)}` : 'Repas du soir offert'}${autres}.`;
};
const bilanDeChoix = (r) => el('div', { class: 'bilan' },
  annonces(r),
  r.repas === undefined ? null : el('p', { class: 'repas' }, direRepas(r)),
  // Deux rubriques quand la mer a aussi changé quelque chose après le choix.
  r.ensuite?.length ? [rubrique('Votre choix'), valeurs(r.changements) ?? el('p', {}, 'Aucune valeur ne bouge.'),
    rubrique('Ensuite, la mer et la route'), valeurs(r.ensuite)] : valeurs(r.changements),
  r.morts.length ? el('p', { class: 'morts' }, el('strong', {}, r.morts.length > 1 ? 'Disparus : ' : 'Disparu : '),
    liste.format(r.morts.map((m) => (m.cause ? `${m.nom} (${m.cause})` : m.nom))), '.') : null,
  r.recrues.length ? el('p', { class: 'recrues' }, el('strong', {}, 'À bord : '), liste.format(r.recrues), '.') : null,
  r.objet ? el('p', { class: 'trouvaille' }, logoObjet(r.objet.id), el('span', {}, r.objet.texte)) : null,
  r.causes.length ? el('ul', { class: 'causes' }, r.causes.filter((c) => c.texte !== r.objet?.texte).map((c) => el('li', {},
    c.genre ? el('strong', { class: c.ton }, `${c.genre} : `) : null, insecables(c.texte)))) : null);

/** La carte de résultat ; `bord` la jette. */
function resultat(vue, r, bord, extra = [], base = {}) {
  return {
    ...base, resultat: true, grave: r.grave || base.grave, replique: '', type: 'Ce que ça donne', titre: r.choix,
    // Le dessin n'occupe que la place libre : la carte le retire quand le bilan est long.
    art: r.morts.length ? 'deuil' : vue.ecran.type === 'arrivee' || vue.scene.eclair ? `ile:${vue.scene.decor}:${vue.scene.ileId}` : 'nuit',
    recit: [r.phrase], extra: [bilanDeChoix(r), ...extra], bords: [bord],
  };
}

const deuil = (e) => {
  if (!e.morts.length) return '';
  return e.deuils.length ? e.deuils.map((d) => `${d.titre} : ${liste.format(d.noms)}.`).join(' ')
    : `Vous avez perdu ${liste.format(e.morts)}.`;
};

/**
 * Carte à afficher. `ctx` : { envoyer(action), changer() (même écran, carte suivante),
 * local, nuit (nuit sans décision repliée), nav, avant (ligne « Juste avant ») }.
 */
export function carte(vue, ctx) {
  const e = vue.ecran;
  const { envoyer, changer, local, nav } = ctx;
  const r = vue.resultat;
  const bord = (cote, verbe, a, extra = {}) => ({
    cote, bloque: a?.indisponible, verbe, puces: a ? prix(a) : [], prevu: a?.prevu, ton: ton(a), choisir: () => envoyer(a.action), ...extra,
  });
  const soigner = e.aSoigner?.bouton
    ? el('button', { type: 'button', class: 'soigner', clic: nav.soigner }, `✚ Soigner (${vue.bandeau.inaptes})`) : null;
  // L'atelier : proposé les soirs où il peut encore servir.
  const atelier = e.fabriquer?.length
    ? el('button', { type: 'button', class: 'soigner', clic: () => nav.fabriquer(e.fabriquer) },
    e.fabriquer.some((o) => o.id === 'radeau') ? 'L\'atelier : objet ou radeau' : 'L\'atelier : fabriquer un objet') : null;
  // Le passé proche accompagne la carte : ce qu'on vient de faire, puis la nuit sans histoire.
  const nuit = r?.note ? [el('strong', {}, 'Cette nuit : '), saillante(r.causes),
    el('span', { class: 'fx' }, [...r.changements, ...(r.ensuite ?? [])].map((c) => el('span', { class: c.bon ? 'bon' : 'mauvais' },
      `${c.nom.toLowerCase()} ${c.avant} → ${c.apres}`))),
    r.repas === undefined ? null : el('span', { class: 'repas' }, ` ${direRepas(r)}`)] : null;
  const passe = ctx.avant && !e.grave ? el('span', { class: 'juste-avant' }, ctx.avant) : null;
  const note = nuit || passe ? el('div', { class: 'note' }, passe, nuit) : null;
  const base = { aide: e.aides.join(' '), replique: e.replique, grave: e.grave };
  // Le résultat d'un choix passe avant la carte suivante ; les explications restent pour celle-ci.
  if (r?.attente) {
    return resultat(vue, r, { cote: 'seul', verbe: r.fin ? 'Voir le bilan' : 'Continuer', choisir: ctx.jeter });
  }

  switch (e.type) {
    case 'prologue': {
      const depart = () => envoyer(e.actions[0].action);
      if (local.regle === null) {
        return {
          ...base, type: 'Départ', art: 'mouette', titre: 'La mer saisit tout',
          recit: [`Il reste ${vue.bandeau.joursTotal} jours et un peu de terre. Vous avez un radeau.`],
          bords: [{ cote: 'g', verbe: 'Les règles', puces: [{ texte: `${e.regles.length} cartes` }], choisir: () => { local.regle = 0; changer(); } },
            { cote: 'd', verbe: 'Partir', choisir: depart }],
        };
      }
      const r = e.regles[local.regle];
      const suite = local.regle + 1 < e.regles.length;
      return {
        type: `Règle ${local.regle + 1} sur ${e.regles.length}`, art: 'mouette', titre: r.titre, recit: [r.detail],
        bords: suite ? [{ cote: 'g', verbe: 'Partir', choisir: depart },
          { cote: 'd', verbe: 'Suite', choisir: () => { local.regle += 1; changer(); } }]
          : [{ cote: 'seul', verbe: 'Partir', choisir: depart }],
      };
    }
    case 'planification': {
      const [pire] = [...e.situation].sort((a, b) => GRAVITE[b.niveau] - GRAVITE[a.niveau]);
      // Fouiller n'est le « bon » geste que s'il manque à manger et qu'il reste du temps.
      const niveau = (cle) => e.situation.find((x) => x.cle === cle)?.niveau;
      const fouiller = niveau('vivres') === 'danger' && niveau('jours') !== 'danger';
      // Sous les deux bords, au toucher seulement : réparer ne se glisse pas.
      const reparer = e.reparer ? {
        verbe: e.reparer.libelle, note: e.reparer.note, puces: e.reparer.sur, icone: 'groupe-atelier',
        choisir: () => envoyer(e.reparer.action),
      } : null;
      return {
        ...base, tiers: reparer, type: e.etiquettes.map((t) => t.texte).join(' · '), art: `ile:${vue.scene.decor}:${vue.scene.ileId}`, titre: e.titre,
        recit: [pire.detail, sansRemede(e)],
        extra: [note, soigner],
        bords: [bord('g', e.actions[0].court, e.actions[0], { ton: fouiller ? 'oui' : 'non' }),
          bord('d', e.actions[1].court, e.actions[1], { ton: fouiller ? 'non' : 'oui' })],
      };
    }
    case 'apparition': {
      const [approcher, ignorer] = e.actions;
      return {
        ...base, type: 'En mer', art: e.art, titre: e.titre, recit: e.textes, extra: [note],
        bords: [{ ...bord('g', 'Garder le cap', ignorer), ton: 'gris', puces: [{ texte: 'la route continue' }] },
          { ...bord('d', 'Aller voir', approcher), ton: 'gris', puces: [{ texte: '−½ journée', ton: 'mauvais' }, { texte: 'du butin ?', ton: 'bon' }, { texte: '⚠ peut-être un risque', ton: 'mauvais' }] }],
      };
    }
    case 'dilemme': {
      const [droite, gauche] = e.actions;
      return {
        ...base, type: e.surtitre, art: `mer:${vue.scene.image}:${e.art}`, titre: e.titre, recit: e.textes,
        extra: [note, e.actions.every((a) => a.connu || a.parler) ? null
          : el('p', { class: 'carnet' }, 'Chiffres cachés : choisissez une fois pour les voir.')],
        bords: [bord('g', gauche.court, gauche), bord('d', droite.court, droite)],
      };
    }
    case 'rapport':
    case 'arrivee':
    case 'bilanNuit': {
      const [a] = e.actions;
      const suivre = { cote: 'seul', verbe: a.libelle, puces: a.note ? [{ texte: a.note }] : [], choisir: () => envoyer(a.action) };
      // La carte de résultat remplace la carte de récit (absente d'une partie ancienne).
      if (r && !r.note) {
        return resultat(vue, r, suivre, [
          danger(e.alerte),
          sansRemede(e) ? el('p', { class: 'recit' }, sansRemede(e)) : null,
          soigner, atelier,
        ], base);
      }
      const morts = deuil(e);
      // Au plus deux phrases ; tout le reste est au journal.
      const phrases = morts ? [morts] : [...e.textes, saillante(e.lignes)].filter(Boolean).slice(0, 2);
      return {
        ...base, grave: Boolean(morts),
        type: vue.scene.eclair ? 'Fouille éclair' : e.type === 'arrivee' ? 'Arrivée' : e.type === 'rapport' ? 'Le soir' : 'La nuit est passée',
        art: morts ? 'deuil' : e.type === 'arrivee' || vue.scene.eclair ? `ile:${vue.scene.decor}:${vue.scene.ileId}` : 'nuit',
        titre: e.type === 'bilanNuit' ? 'Au réveil' : e.titre,
        recit: phrases.length ? phrases : ['Rien à signaler.'],
        extra: [
          el('p', { class: 'fx resultats' }, puces(e.changements, e.pertes).map((p) => el('span', { class: p.ton }, p.texte))),
          sansRemede(e) ? el('p', { class: 'recit' }, sansRemede(e)) : null,
          danger(e.alerte), note, liens(e.lignes.length ? lien('Tout lire', nav.journal) : null), soigner, atelier,
        ],
        bords: [suivre],
      };
    }
    case 'epreuve': return { ouverture, probleme: unProbleme, bilan: bilanEpreuve }[e.epreuve.phase](vue, ctx, base);
    case 'aLEau': return aLEau(vue, ctx, base);
    // La carte d'entrée : « Parler », et « Passer son chemin » quand la rencontre est libre.
    case 'negociation': {
      const g = e.negociation;
      const bords = e.actions.map((a, i) => ({
        cote: e.actions.length === 1 ? 'seul' : i ? 'd' : 'g', verbe: a.libelle, ton: 'gris', choisir: () => envoyer(a.action),
      }));
      return { ...base, type: e.surtitre, art: e.art, titre: e.titre, recit: [g.situation, g.muet ? g.orateur : ''], extra: [note], bords };
    }
    case 'butin': {
      const [meds, recrue] = e.actions;
      return {
        ...base, type: e.surtitre, art: 'mouette', titre: e.titre, recit: e.textes,
        bords: [{ cote: 'g', verbe: meds.libelle, ton: 'oui', choisir: () => envoyer(meds.action) },
          { cote: 'd', verbe: recrue.libelle, bloque: recrue.indisponible, ton: 'oui', puces: [{ texte: '2 candidats' }], choisir: () => envoyer(recrue.action) }],
      };
    }
    case 'recrutement': return recrutement(vue, ctx, base);
    case 'chef': return chef(vue, ctx, base);
    case 'quai': return quai(vue, ctx, base);
    case 'soins': return soins(vue, ctx, base);
    case 'soiree': return soiree(vue, ctx, base);
    case 'fuite': return fuite(vue, ctx, base);
    case 'corps': {
      const [sepulture, manger] = e.actions;
      return {
        grave: true, aide: base.aide, type: 'La faim', art: 'faim', titre: 'Il manque à manger', recit: e.textes,
        bords: [bord('g', sepulture.court, sepulture), bord('d', manger.libelle, manger)],
      };
    }
    case 'sacrifices': return sacrifices(vue, ctx);
    default: return fin(vue, ctx, base);
  }
}

/** Les 4 missions, découvertes ensemble : on peut garder quelqu'un pour la suite. */
function ouverture(vue, { envoyer }, base) {
  const e = vue.ecran;
  return {
    ...base, couvre: true, orage: true, type: 'En mer', art: e.art, titre: e.titre, recit: e.textes,
    extra: el('ol', { class: 'problemes' }, e.epreuve.missions.map((m) => el('li', {},
      el('strong', {}, m.titre, el('span', { class: 'groupe-mission' }, m.groupe)),
      ligneObjet(m.objet),
      m.danger ? el('span', { class: 'mortel' }, `! ${m.danger}`) : null))),
    bords: [{ cote: 'seul', verbe: e.actions[0].libelle, choisir: () => envoyer(e.actions[0].action) }],
  };
}

/** Logo d'un objet, ou rien tant que l'image manque. */
function logoObjet(id) {
  const style = fond(`objets/${id}`);
  return style ? el('span', { class: 'logo-objet', style, 'aria-hidden': 'true' }) : null;
}

/** « Longue-vue à bord. » (coche) ou « Sans longue-vue : … » (croix). */
const ligneObjet = (o) => (o ? el('span', { class: `objet-mission ${o.a ? 'a-bord' : 'manque'}` },
  logoObjet(o.id), el('span', {}, `${o.a ? '✓' : '✗'} ${o.texte}`)) : null);

/** Le niveau et ses effets, tels qu'ils seront appliqués. */
const issueDite = (x) => [el('b', { class: `niveau ${x.cle}` }, `${x.niveau} : `), x.effet];

/** Une mission : une ligne par envoi possible, le résultat écrit avant de choisir. */
function unProbleme(vue, { envoyer }, base) {
  const e = vue.ecran;
  const t = e.epreuve;
  const ligne = (x) => el('button', { type: 'button', class: 'envoi', clic: () => envoyer({ type: 'ENVOYER', id: x.id }) },
    el('strong', {}, x.groupe ? `${x.nom} · ${x.groupe}` : x.nom), el('span', {}, issueDite(x)));
  const restent = t.personnes.filter((x) => x.raison).map((x) => `${x.nom} (${x.raison.replace(/\.$/, '').toLowerCase()})`);
  return {
    ...base, couvre: true, probleme: true, orage: true, type: e.surtitre, art: e.art, titre: e.titre, recit: e.textes,
    // La route est masquée pendant l'épreuve : les planches suivent « Mission n sur 4 », sans hauteur en plus.
    marque: planches(vue.bandeau),
    extra: [ligneObjet(t.objet), el('p', { class: 'consigne' }, t.consigne), t.gain ? el('p', { class: 'consigne discret' }, t.gain) : null,
      el('div', { class: 'envois' }, t.personnes.filter((x) => !x.raison).map(ligne),
        restent.length ? el('p', { class: 'envoi ferme' }, `Restent à bord : ${restent.join(', ')}.`) : null)],
    bords: [{ cote: 'seul', verbe: e.actions.at(-1).libelle, puces: [{ texte: `${t.aucun.niveau} : ${t.aucun.effet}` }],
      choisir: () => envoyer({ type: 'ENVOYER', id: null }) }],
  };
}

/** Le bilan des quatre envois. */
function bilanEpreuve(vue, { envoyer }, base) {
  const e = vue.ecran;
  return {
    ...base, orage: true, resultat: true, type: 'En mer', art: e.art, titre: e.titre, recit: e.textes,
    extra: el('ul', { class: 'problemes' }, e.epreuve.resultats.map((r) => el('li', {},
      el('strong', {}, `${r.titre} · ${r.qui}`), el('span', {}, issueDite(r))))),
    bords: [{ cote: 'seul', verbe: e.actions[0].libelle, choisir: () => envoyer(e.actions[0].action) }],
  };
}

/** Quelqu'un est à l'eau : on choisit qui plonge ou quoi lancer. */
function aLEau(vue, { envoyer, jouer }, base) {
  const e = vue.ecran;
  // Avec les mini-jeux, l'envoi se joue ; le risque écrit dit ce que vaut chaque geste.
  const ligne = (x) => el('button', { type: 'button', class: 'envoi', clic: () => envoyer({ type: jouer ? 'REPECHER' : 'SAUVER', id: x.id }) },
    el('strong', {}, x.nom), el('span', {}, jouer ? x.effetJeu : x.effet));
  const rien = e.aLEau.choix.at(-1);
  return {
    ...base, couvre: true, probleme: true, orage: true, grave: true, type: 'En mer', art: e.art, titre: e.titre, recit: e.textes,
    extra: [e.aLEau.note ? el('p', { class: 'consigne' }, e.aLEau.note) : null,
      el('div', { class: 'envois' }, e.aLEau.choix.slice(0, -1).map(ligne))],
    bords: [{ cote: 'seul', verbe: rien.nom, puces: [{ texte: rien.effet }], choisir: () => envoyer({ type: 'SAUVER', id: null }) }],
  };
}

/** « Qui monte ? » : portrait, nom et groupe, rien d'autre. Le bonus se découvre quand la carte se retourne. */
function recrutement(vue, { envoyer }, base) {
  const e = vue.ecran;
  const colonne = (c) => {
    const image = el('div', { class: 'art' });
    image.innerHTML = portrait(c.id); // dessin constant
    return el('div', { class: 'candidat' }, image,
      el('strong', {}, c.nom),
      el('span', { class: 'tablee' }, c.tablee.nom));
  };
  return {
    ...base, type: e.surtitre, titre: e.titre, recit: e.textes,
    extra: [el('div', { class: 'candidats' }, e.candidats.map(colonne)),
      // Chef Merlin : une fois par jour d'attente.
      e.relance ? el('button', { type: 'button', class: 'soigner', clic: () => envoyer({ type: 'RELANCER' }) }, e.relance) : null],
    bords: e.actions.map((a, i) => ({
      // Gris des deux côtés : la couleur ne doit pas trahir le bonus.
      cote: i ? 'd' : 'g', verbe: `Prendre ${e.candidats[i].nom}`, ton: 'gris',
      choisir: () => envoyer(a.action),
    })),
  };
}

/** Le dessin d'une case : le portrait, ou sa silhouette tant que la personne est bloquée. */
function vignette(c) {
  if (!c.secret) return visage(c.id);
  const style = fond(`ombres/portraits/${c.id}`);
  const n = el('span', { class: 'visage', 'aria-hidden': 'true' });
  // Sans image de silhouette, la case reste vide : rien ne doit trahir le personnage.
  if (style) n.append(el('span', { class: 'px-portrait', style }));
  return n;
}

/** Le choix du chef : 19 cases ; on en touche une, on lit son bonus, puis on confirme. */
function chef(vue, { envoyer, changer, local }, base) {
  const e = vue.ecran;
  const choisi = e.cases.find((c) => c.id === local.chef);
  const fiche = el('div', { class: 'fiche-chef', role: 'status' }, choisi
    ? [el('strong', {}, choisi.groupe ? `${choisi.nom} · ${choisi.groupe}` : choisi.nom),
      el('span', {}, choisi.bloque || choisi.texte),
      choisi.plus && !choisi.bloque ? el('span', {}, choisi.plus) : null]
    : el('span', {}, 'Un adulte, pour commencer.'));
  const cases = el('div', { class: 'cases' }, e.cases.map((c) => el('button', {
    type: 'button', class: `case${c.bloque ? ' bloquee' : ''}${c.id === local.chef ? ' choisie' : ''}`,
    'aria-label': c.secret ? 'Personnage à débloquer' : c.nom, 'aria-pressed': String(c.id === local.chef),
    clic: () => { local.chef = c.id; changer(); },
  }, vignette(c), c.secret ? el('b', {}, '???') : null)));
  const pret = choisi && !choisi.bloque ? choisi : null;
  return {
    ...base, chef: true, type: 'Départ', titre: e.titre, recit: e.textes, extra: [cases, fiche],
    bords: [{ cote: 'seul', verbe: pret ? `Choisir ${pret.nom}` : 'Choisir', bloque: pret ? '' : choisi ? 'Pas encore.' : 'Touchez un portrait.',
      choisir: () => envoyer({ type: 'CHEF', id: pret.id }) }],
  };
}

/** Au quai : attendre du monde à gauche, partir à droite. */
function quai(vue, { envoyer, nav }, base) {
  const e = vue.ecran;
  const q = e.quai;
  const [attendre, partir] = e.actions;
  const bordDe = (cote, a, choisir) => ({
    cote, verbe: a.libelle, bloque: a.indisponible, ton: 'gris', puces: [{ texte: a.note }], choisir,
  });
  // Seul, le départ demande une confirmation : c'est presque perdu d'avance.
  const depart = () => {
    if (!q.seul) return envoyer(partir.action);
    return nav.confirmer({
      titre: 'Partir seul ?', textes: ['Seul, c\'est presque impossible. Partir quand même ?'],
      garder: 'Rester au quai', agir: 'Partir', action: partir.action,
    });
  };
  return {
    ...base, quai: true, type: q.etat, art: e.art, titre: e.titre, recit: e.textes,
    extra: [el('p', { class: 'rappel' }, q.reserve),
      el('p', { class: 'rappel' }, q.attente)],
    bords: [bordDe('g', attendre, () => envoyer(attendre.action)), bordDe('d', partir, depart)],
  };
}

/** Le soir : une case par activité proposée ; « Dormir » reste sous le pouce. */
function soiree(vue, { envoyer }, base) {
  const e = vue.ecran;
  const [dormir] = e.actions;
  const vignetteDe = (cle) => {
    const style = fond(cle);
    return style ? el('span', { class: 'vignette-soir', style, 'aria-hidden': 'true' }) : null;
  };
  return {
    ...base, couvre: true, probleme: true, type: e.surtitre, titre: e.titre, recit: e.textes,
    extra: el('div', { class: 'envois' }, e.soiree.map((x) => el('button', {
      type: 'button', class: 'envoi', clic: () => envoyer({ type: 'SOIR', id: x.id }),
    }, vignetteDe(x.image), el('strong', {}, x.titre), el('span', {}, x.texte)))),
    bords: [{ cote: 'seul', verbe: dormir.libelle, puces: [{ texte: dormir.note }], choisir: () => envoyer(dormir.action) }],
  };
}

/** Le radeau prend l'eau : une liste comme le soir, ni balayage ni glisser vers le haut. */
function fuite(vue, { envoyer, nav }, base) {
  const e = vue.ecran;
  const rien = e.actions.at(-1);
  // Au dernier soir, renoncer à réparer se confirme : le bouton par défaut garde le radeau.
  const renoncer = () => (e.fuite.dernier ? nav.confirmer({
    titre: e.titre, textes: e.textes, garder: e.fuite.garder, agir: rien.libelle, action: rien.action,
  }) : envoyer(rien.action));
  return {
    ...base, couvre: true, probleme: true, grave: true, type: e.surtitre, art: e.art, titre: e.titre, recit: e.textes,
    extra: el('div', { class: 'envois' }, e.fuite.choix.map((x) => (x.raison
      ? el('p', { class: 'envoi ferme' }, `${x.nom} (${x.raison.toLowerCase()})`)
      : el('button', { type: 'button', class: 'envoi', clic: () => envoyer({ type: 'COLMATER', id: x.id }) },
        el('strong', {}, x.nom), el('span', {}, x.effet))))),
    bords: [{ cote: 'seul', verbe: rien.libelle, choisir: renoncer }],
  };
}

/** Une carte par personne à soigner, puis le radeau ; la nuit suit la dernière réponse. */
function soins(vue, { envoyer, changer, local }, base) {
  const s = vue.ecran.soins;
  const [passer] = vue.ecran.actions;
  const meds = vue.bandeau.medicaments;
  const repas = { texte: s.repas };
  /** Ce qui reste à décider dans la vue `v`. */
  const restant = (v) => {
    const p = v.ecran.soins?.personnes.find((x) => x.possible && !local.ignores.has(x.id));
    if (p) return p;
    return v.ecran.soins?.assainir && !local.ignores.has(null) ? { id: null } : null;
  };
  const courant = restant(vue);
  if (!courant) {
    return {
      ...base, type: 'La nuit', art: 'nuit', titre: 'On mange, on dort',
      recit: [meds ? 'Plus rien à soigner ce soir.' : 'Plus de médicament à bord.'],
      bords: [{ cote: 'seul', verbe: 'Dormir', puces: [repas], choisir: () => envoyer(passer.action) }],
    };
  }
  const nom = courant.id === null ? 'Nettoyer le radeau\u00a0?' : `Soigner ${courant.nom}\u00a0?`;
  return {
    type: `Avant la nuit · ${meds} médicament${meds > 1 ? 's' : ''}`, art: 'nuit', titre: nom, aide: base.aide,
    recit: [courant.id === null ? 'Les maladies sont fréquentes à bord.' : `${courant.etat}. Peut mourir cette nuit.`, repas.texte],
    bords: [
      // La pile finie, la carte « Dormir » annonce le repas : la nuit n'est jamais passée d'office.
      { cote: 'g', verbe: 'Pas ce soir', ton: 'non', choisir: () => { local.ignores.add(courant.id); changer(); } },
      { cote: 'd', verbe: courant.id === null ? 'Nettoyer' : 'Soigner', ton: 'oui', puces: [{ texte: '−1 médicament', ton: 'mauvais' }],
        choisir: () => envoyer({ type: 'SOIGNER', id: courant.id }, { apres: () => local.ignores.add(courant.id) }) },
    ],
  };
}

/** Pile des victimes tirées : « arrêter » envoie le nombre accepté, après confirmation. */
function sacrifices(vue, { envoyer, changer, local }) {
  const e = vue.ecran;
  const prev = e.sacrifices;
  const max = prev.length - 1;
  const n = local.sacrifies;
  const morts = (k) => ({ texte: `${prev[k].total} mort${prev[k].total > 1 ? 's' : ''} en tout`, ton: 'mauvais' });
  const envoi = () => envoyer({ type: 'SACRIFIER', nombre: local.sacrifies });
  // Cartes graves : ni réplique, ni humour, ni vert, ni rouge.
  const base = { grave: true, aide: e.aides.join(' '), type: 'La faim', art: 'faim' };
  if (local.confirmation) {
    return {
      ...base, titre: `${n} personne${n > 1 ? 's' : ''}. C'est irréversible.`,
      recit: [`Tués par votre décision : ${prev[n].n}. Morts de faim ensuite : ${prev[n].faim}.`],
      bords: [{ cote: 'g', verbe: 'Revenir', choisir: () => { local.confirmation = false; local.sacrifies -= 1; changer(); } },
        { cote: 'd', verbe: 'Confirmer', puces: [morts(n)], choisir: envoi }],
    };
  }
  const v = e.victimes[n];
  const nom = v?.enfant ? v.nom.split(' ')[0] : v?.nom ?? 'un membre de l\'équipage';
  return {
    ...base, titre: `Sacrifier ${nom}\u00a0?`,
    recit: [v?.enfant ? `${nom} est une enfant.` : e.textes[0].split('. ')[0] + '.', 'C\'est irréversible.'],
    bords: [{ cote: 'g', verbe: n ? 'Arrêter là' : 'Ne tuer personne', puces: [morts(n)],
      choisir: () => { if (n) { local.confirmation = true; changer(); } else envoi(); } },
    { cote: 'd', verbe: 'Sacrifier', puces: [morts(n + 1)],
      choisir: () => { local.sacrifies = n + 1; local.confirmation = n + 1 >= max; changer(); } }],
  };
}

/** La compétence la plus proche : un seul bouton, qui ouvre l'arbre sur elle. */
function prochaine(f, nav) {
  const p = f.prochaine;
  if (!p) return el('p', { class: 'recit' }, 'Toutes les compétences sont acquises.');
  const barre = el('progress', { max: String(p.prix), value: String(Math.min(p.prix, f.points)), 'aria-hidden': 'true' });
  return el('button', { type: 'button', class: `prochaine${p.payable ? ' payable' : ''}`, clic: () => nav.savoirs(p.id) },
    logo(p.image),
    el('span', {}, el('strong', {}, `${p.nom} · ${p.arbreNom}`),
      el('small', {}, p.payable ? `Vous pouvez débloquer : ${p.prix} points` : `Encore ${p.manque} point${p.manque > 1 ? 's' : ''}`), barre));
}

function fin(vue, { nav }, base) {
  const e = vue.ecran;
  const f = e.fin;
  const personne = !vue.bandeau.equipage;
  // Le naufrage montre le radeau qui se fend, même s'il ne reste personne.
  const coule = f.motif === 'naufrage';
  return {
    grave: personne, fete: f.victoire, gens: vue.scene.passagers,
    type: f.victoire ? 'Fin · victoire' : 'Fin', art: coule ? 'tempete:radeau' : personne ? null : f.victoire ? 'victoire' : 'mouette', titre: e.titre,
    replique: personne || f.sobre || coule ? '' : f.victoire ? 'Arrivés. Je dois revoir mes prévisions.' : 'La mer a gagné.',
    recit: [f.cause, f.conseil], aide: base.aide,
    extra: [
      // Les points d'abord, puis la compétence la plus proche (design/specs/11 § 2).
      el('p', { class: 'fin-points' }, el('strong', {}, `+${f.xp} point${f.xp > 1 ? 's' : ''}`), el('span', {}, `${f.points} à dépenser`)),
      prochaine(f, nav),
      f.debloques.map((t) => el('p', { class: 'tablee-change' }, t)),
      f.presentation ? el('p', { class: 'recit' }, f.presentation) : null,
      // Tous les chiffres de la partie sont dans le détail.
      liens(lien('Voir le détail', () => nav.detail([...f.chiffres, ...f.detail]))),
    ],
    bords: [{ cote: 'g', verbe: 'Menu', choisir: nav.menu }, { cote: 'd', verbe: 'Rejouer', choisir: nav.nouvelle }],
  };
}
