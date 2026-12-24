/** Écrans d'une partie : ils partagent la même structure, décrite par la vue. */
import { el, bouton, ecran, titre } from '../dom.js';
import { scene } from '../composants/scene.js';
import { icone } from '../composants/icones.js';

const NOMS = { vivres: 'Vivres', equipage: 'À bord', moral: 'Moral', inaptes: 'Blessés et malades', outils: 'Outils' };
const MARQUES = { ok: 'ok', juste: 'attention', danger: 'danger' };

const effets = (liste) => liste.map((e) => el('span', { class: `effet ${e.ton}` }, e.icone ? icone(e.icone) : null, e.texte));
const rangee = (nom, classe, contenu) => el('span', { class: `rangee ${classe}` },
  el('span', { class: 'rangee-nom' }, classe === 'risque' ? icone('attention') : null, nom),
  el('span', { class: 'rangee-effets' }, contenu));

/** Planche de choix : ce qui est sûr, puis ce qui est risqué. */
function planche(a, envoyer) {
  return el('button', { type: 'button', class: 'action planche', clic: () => envoyer(a.action) },
    el('span', { class: 'planche-titre' }, el('span', {}, a.libelle),
      a.duree ? el('span', { class: 'action-detail' }, a.duree) : null),
    a.inconnu ? rangee('Risque', 'risque', 'Conséquences inconnues') : null,
    a.sur.length ? rangee('Sûr', 'sur', effets(a.sur)) : null,
    a.risques.map((r) => rangee('Risque', 'risque', [effets(r.effets),
      r.chance ? el('span', { class: 'effet chance' }, `(${r.chance})`) : null])),
    a.note ? el('span', { class: 'action-detail' }, a.note) : null);
}

/** Sacrifices : un compteur, les conséquences exactes et un bouton qui dit l'acte. */
function selecteur(previsions, envoyer, confirmer) {
  let n = 0;
  const valeur = el('strong', { class: 'compte' });
  const annonce = el('p', { class: 'annonce', 'aria-live': 'polite' });
  const libelle = el('span', { class: 'action-libelle' });
  const personnes = (k) => `${k} personne${k > 1 ? 's' : ''}`;
  const afficher = () => {
    const p = previsions[n];
    valeur.textContent = String(n);
    annonce.textContent = `Tués par votre décision : ${p.n}. Morts de faim ensuite : ${p.faim}. Total : ${p.total}.`;
    libelle.textContent = n ? `Sacrifier ${personnes(n)}` : 'Ne tuer personne';
  };
  const pas = (d, signe, nom) => el('button', {
    type: 'button', class: 'action pas', 'aria-label': nom,
    clic: () => { n = Math.min(previsions.length - 1, Math.max(0, n + d)); afficher(); },
  }, signe);
  const valider = () => {
    const envoi = () => envoyer({ type: 'SACRIFIER', nombre: n });
    if (n) confirmer(`Sacrifier ${personnes(n)}`, envoi);
    else envoi();
  };
  const final = el('button', { type: 'button', class: 'action', clic: valider }, libelle);
  afficher();
  return {
    zone: el('div', { class: 'selecteur' }, el('div', { class: 'compteur' }, pas(-1, '−', 'Un de moins'), valeur,
      pas(1, '+', 'Un de plus')), annonce),
    bouton: final,
  };
}

/** Soins du soir : une ligne par personne à soigner. */
function listeSoins(s, envoyer) {
  const soigner = (id, libelle, classe = 'action') => el('button',
    { type: 'button', class: classe, clic: () => envoyer({ type: 'SOIGNER', id }) }, libelle);
  return el('ul', { class: 'soins' },
    s.personnes.map((p) => el('li', {},
      el('span', {}, el('strong', {}, p.nom), el('span', { class: 'mauvais' }, icone('blesse'), p.etat),
        el('span', { class: 'discret' }, p.possible ? 'peut mourir cette nuit' : 'aucun médicament restant')),
      p.possible ? soigner(p.id, 'Soigner', s.principal ? 'action principal' : 'action') : null)),
    s.assainir ? el('li', {}, el('span', {}, el('strong', {}, 'Le radeau'), el('span', { class: 'mauvais' }, 'maladies fréquentes')),
      soigner(null, 'Assainir')) : null);
}

function actionsDe(e, envoyer, nav) {
  if (e.type === 'corps') return e.actions.map((a) => planche(a, envoyer));
  if (e.type === 'fin') return [bouton('Rejouer', nav.nouvelle, '', 'principal'), bouton('Menu', nav.menu)];
  return e.actions.map((a) => (e.actions.length === 1
    ? bouton(a.libelle, () => envoyer(a.action), a.note, a.secondaire ? '' : 'principal')
    : planche(a, envoyer)));
}

/** Morts, arrivants puis cases avant → après. */
function resultats(e) {
  const liste = new Intl.ListFormat('fr');
  const cases = e.changements.map((c) => {
    const delta = c.apres - c.avant;
    const mieux = c.cle === 'inaptes' ? delta < 0 : delta > 0;
    return el('div', { class: 'resultat' },
      el('dt', {}, NOMS[c.cle]),
      el('dd', {}, el('strong', {}, delta ? `${c.avant} → ${c.apres}` : String(c.apres)),
        el('span', { class: delta ? (mieux ? 'bon' : 'mauvais') : '' },
          delta ? (delta > 0 ? `+${delta}` : `−${-delta}`) : 'inchangé')));
  });
  const deuil = e.deuils.length
    ? e.deuils.map((d) => `${d.titre} : ${liste.format(d.noms)}.`).join(' ')
    : `Vous avez perdu ${liste.format(e.morts)}.`;
  return [
    e.morts.length ? el('p', { class: 'deuil' }, icone('danger'), deuil) : null,
    e.arrivants.length
      ? el('p', { class: 'bon' }, `${liste.format(e.arrivants)} ${e.arrivants.length > 1 ? 'montent' : 'monte'} à bord.`) : null,
    cases.length ? el('dl', { class: cases.length > 3 ? 'resultats serres' : 'resultats' }, cases) : null,
  ];
}

function bilanFinal(f, voirDetail, nav) {
  return [
    el('p', { class: 'cause' }, f.cause),
    f.conseil ? el('p', { class: 'conseil' }, el('strong', {}, 'La prochaine fois'), f.conseil) : null,
    el('dl', { class: 'resultats' }, f.chiffres.map((c) => el('div', { class: 'resultat' },
      el('dt', {}, c.nom), el('dd', {}, el('strong', {}, c.valeur))))),
    el('p', { class: 'bon' }, `Expérience gagnée : +${f.xp}`),
    el('div', { class: 'duo' },
      el('button', { type: 'button', class: 'lien', clic: () => voirDetail(f.detail) }, 'Voir le détail'),
      f.apprendre ? el('button', { type: 'button', class: 'lien', clic: nav.savoirs }, 'Apprendre un savoir') : null),
  ];
}

/** `envoyer(action)` transmet l'action ; `nav` ouvre les autres pages et panneaux. */
export function jeu(vue, envoyer, nav, voirDetail) {
  const e = vue.ecran;
  const paragraphes = e.textes.map((t) => el('p', {}, t));
  const lignes = e.lignes.length
    ? el('ul', { class: 'lignes' }, e.lignes.map((l) => el('li', { class: l.ton }, l.texte))) : null;
  const sacrifice = e.sacrifices ? selecteur(e.sacrifices, envoyer, nav.confirmerSacrifice) : null;
  const soigner = e.aSoigner ? el('div', { class: 'a-soigner' },
    el('p', {}, icone('blesse'), el('span', {}, e.aSoigner.texte)),
    e.aSoigner.bouton ? el('button', { type: 'button', class: 'action', clic: nav.soigner }, 'Soigner') : null) : null;
  return ecran(
    // Corps et sacrifices : ni scène ni icône, des mots seulement.
    [e.type === 'corps' || e.type === 'sacrifices' ? null : scene(vue.scene),
      e.surtitre ? el('p', { class: 'surtitre' }, e.surtitre) : null,
      titre(e.titre),
      // La situation précède tout : un danger doit se voir sans défiler.
      e.situation.map((s) => el('p', { class: `situation ${s.niveau}` }, icone(MARQUES[s.niveau]),
        el('span', {}, el('strong', {}, `${s.titre} : `), s.detail))),
      // Une notion nouvelle s'explique en une phrase, là où elle apparaît.
      e.aides.map((t) => el('p', { class: 'aide' }, el('strong', {}, 'À savoir : '), t)),
      // Sur une île, le soin précède le choix ; le soir, il suit le récit de la journée.
      e.type === 'planification' ? soigner : null,
      e.etiquettes.length
        ? el('ul', { class: 'etiquettes' }, e.etiquettes.map((t) => el('li', { class: t.ton }, icone(t.icone), t.texte))) : null,
      e.fin ? bilanFinal(e.fin, voirDetail, nav) : null,
      // Une phrase de situation, puis les chiffres, puis le récit.
      paragraphes,
      e.soins ? listeSoins(e.soins, envoyer) : null,
      sacrifice?.zone ?? null,
      e.changements.length ? resultats(e) : null,
      lignes,
      e.type === 'planification' ? null : soigner,
      e.regles.length ? el('ol', { class: 'regles' }, e.regles.map((r) => el('li', {}, icone(r.icone),
        el('span', {}, el('strong', {}, r.titre), ` ${r.detail}`)))) : null,
      e.type === 'prologue' ? el('button', { type: 'button', class: 'lien', clic: nav.equipe }, 'Voir mon équipage') : null],
    sacrifice ? sacrifice.bouton : actionsDe(e, envoyer, nav),
  );
}
