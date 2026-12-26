/** Démarrage : charge et valide le contenu, puis lance l'interface. */
import { logErreur } from './commun/journal.js';

/** Écran bloquant et lisible quand le jeu ne peut pas démarrer (fail fast). */
function erreurFatale(racine, detail) {
  const titre = document.createElement('h1');
  titre.textContent = 'Le jeu ne peut pas démarrer';
  const texte = document.createElement('pre');
  texte.textContent = detail;
  const boite = document.createElement('main');
  boite.className = 'fatale';
  boite.append(titre, texte);
  racine.replaceChildren(boite);
}

const racine = document.getElementById('app');
try {
  // Imports dynamiques : une faute de syntaxe dans le contenu reste lisible à l'écran.
  const { chargerContenu } = await import('./contenu/index.js');
  const charge = chargerContenu();
  if (!charge.ok) {
    logErreur('main', 'contenu invalide', charge.error);
    erreurFatale(racine, charge.error);
  } else {
    const { creerService } = await import('./services/partie.js');
    const { demarrerApp } = await import('./ui/app.js');
    // Ne rejette jamais et n'attend pas plus de quelques secondes : sans image, on joue en SVG.
    const { precharger, habiller } = await import('./ui/scene/pixels.js');
    await precharger();
    habiller();
    const graine = Number.parseInt(new URLSearchParams(location.search).get('graine'), 10);
    const lancement = demarrerApp(racine, creerService(charge.data, Number.isInteger(graine) ? { graine } : {}));
    if (!lancement.ok) erreurFatale(racine, lancement.error);
  }
} catch (erreur) {
  logErreur('main', 'démarrage impossible', null, erreur);
  erreurFatale(racine, String(erreur?.message ?? erreur));
}
