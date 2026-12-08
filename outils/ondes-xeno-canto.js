/*
 * Calcule la forme d'onde des chants qui viennent de xeno-canto et produit
 * le fichier data/ondes-xeno-canto.json.
 *
 * Pourquoi : xeno-canto n'envoie pas d'en-tête CORS, donc la page du jeu ne
 * peut pas télécharger ces fichiers pour dessiner leur onde. Une page de
 * xeno-canto.org, elle, le peut : le script s'y exécute.
 *
 * Utilisation :
 *   1. ouvrir n'importe quelle page de https://xeno-canto.org dans Chrome ;
 *   2. ouvrir la console (F12), y coller tout ce fichier, valider ;
 *   3. le navigateur télécharge ondes-xeno-canto.json, à placer dans data/.
 *
 * La liste des espèces est lue sur la branche main du dépôt. Seul le premier
 * enregistrement de chaque espèce est traité : c'est le seul que le jeu joue.
 */
(async () => {
  const ESPECES = "https://raw.githubusercontent.com/etienne-snrd/piafle/main/data/species.json";
  // Nombre de barres enregistrées pour chaque chant. Chaque barre est notée
  // de 0 à f (hexadécimal) : bien assez pour un canevas de 2,5rem de haut.
  const TRANCHES = 120;

  // Même calcul que calculerOnde() dans js/ui.js : énergie de chaque
  // tranche, bruit de fond retiré, maximum ramené à 1, échelle en racine.
  function onde(canal) {
    const pas = Math.floor(canal.length / TRANCHES);
    const energies = [];
    for (let i = 0; i < TRANCHES; i++) {
      let somme = 0;
      for (let j = i * pas; j < (i + 1) * pas; j += 4) somme += canal[j] * canal[j];
      energies.push(Math.sqrt(somme / (pas / 4)));
    }
    const tries = energies.slice().sort((a, b) => a - b);
    const fond = tries[Math.floor(TRANCHES * 0.3)], max = tries[TRANCHES - 1] - fond || 1;
    return energies
      .map(e => Math.round(Math.sqrt(Math.max(0, e - fond) / max) * 15).toString(16))
      .join("");
  }

  const especes = await (await fetch(ESPECES)).json();
  const urls = especes
    .map(e => e.sons && e.sons[0] && e.sons[0].url)
    .filter(url => url && new URL(url).hostname === "xeno-canto.org");

  const ondes = {};
  const ctx = new AudioContext();
  for (const [i, url] of urls.entries()) {
    try {
      const reponse = await fetch(url);
      if (!reponse.ok) throw new Error("HTTP " + reponse.status);
      const son = await ctx.decodeAudioData(await reponse.arrayBuffer());
      ondes[url] = { duree: Math.round(son.duration * 100) / 100, onde: onde(son.getChannelData(0)) };
      console.log(`${i + 1}/${urls.length}`, url);
    } catch (e) {
      console.warn(`${i + 1}/${urls.length}`, url, "échec :", e.message);
    }
  }
  ctx.close();

  const texte = JSON.stringify(ondes, null, 2) + "\n";
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob([texte], { type: "application/json" }));
  lien.download = "ondes-xeno-canto.json";
  lien.click();
  console.log(`${Object.keys(ondes).length} ondes sur ${urls.length} chants.`);
})();
