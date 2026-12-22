# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Rami 71 : jeu de cartes multijoueur (4 joueurs, 7 manches) en React + Vite + TypeScript, sans serveur, publié sur GitHub Pages (https://micka2000.github.io/rami-71/). Contexte produit, public et principes dans `PRODUCT.md`. Règles du jeu, cas particuliers et points ouverts dans `REGLES.md` (la référence).

## Commandes

```bash
npm run dev                                   # http://localhost:5173, un onglet = un joueur
npm test                                      # vitest (shared/**/*.test.ts uniquement)
npx vitest run shared/game.test.ts            # un fichier
npx vitest run -t "achat"                     # les tests dont le nom contient « achat »
npm run typecheck                             # tsc --noEmit
npm run build                                 # typecheck + build (base /rami-71/)
```

`npm run build` sert les fichiers sous `/rami-71/` : pour tester le build, le servir sous ce chemin, pas à la racine.

## Architecture

- **L'hôte est le serveur.** `shared/lobby.ts` (classe `Lobby`) tourne dans le navigateur de celui qui crée la salle : il reçoit les `ClientMsg`, applique les règles via `shared/game.ts`, fait jouer les bots (`tick()`) et renvoie à chaque joueur un `RoomView` qui ne contient que sa propre main (`viewFor`). Toute règle se code dans `shared/`, jamais dans l'interface.
- **Moteur pur.** `shared/game.ts` expose des fonctions qui modifient un `Game` en recevant `now` et un `rng` injectés : c'est ce qui rend les tests déterministes (y compris des parties complètes entre bots dans `bot.test.ts` et `lobby.test.ts`). Les erreurs de règle lèvent `GameError`, renvoyée au joueur comme message.
- **Réseau.** `src/net.ts` est un store (`useSyncExternalStore`) avec trois rôles : `idle`, `host`, `guest`. L'hôte ouvre un `Peer` PeerJS dont l'id dérive du code de salle ; les invités s'y connectent en WebRTC. Le relais TURN (Metered) vient des variables `VITE_TURN_URLS`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`, injectées au build par les secrets GitHub (absentes en local : connexion directe uniquement). Le relais ne sert qu'en secours : son offre gratuite est limitée à 500 Mo par mois, ne pas forcer `iceTransportPolicy: 'relay'`.
- **Sécurité.** Un invité est un pair non fiable : `Lobby.handle` ignore les messages malformés et limite chaque client à 20 messages par seconde. Avant `hello`, l'invité exige de l'hôte une signature (`shared/hostauth.ts`, message `auth` / `authProof`) et retient sa clé publique par salle (`rami71.hostPin.<code>`) ; l'hôte garde sa clé dans `rami71.hostKey`.
- **Solo.** « Jouer contre des bots » fait tourner le `Lobby` en local sans aucun `Peer` : fonctionne hors ligne.
- **Reprise.** L'hôte sauvegarde `lobby.snapshot()` en `sessionStorage` (aussi quand la page passe en arrière-plan) et garde un jeton de reconnexion (`rami71.hostToken`) pour récupérer le même id PeerJS : un hôte qui quitte l'appli puis revient retrouve sa salle, la partie est en pause entre-temps.
- **Écrans.** `src/App.tsx` choisit l'écran selon l'état : `Home` (accueil et salle d'attente), `Table` (partie), `Results` (fin de manche et de partie). `src/sound.ts` : effets sonores synthétisés (Web Audio). `src/changelog.ts` : les nouveautés affichées aux joueurs.

## Outils de développement

En `npm run dev` uniquement (absents du build), `window.__rami` permet d'atteindre des états difficiles à jouer à la main, dans l'onglet de l'hôte :
- `__rami.endRound(final?, winnerIdx?)` : termine la manche (ou la partie avec `final = true`) pour voir l'écran des résultats ;
- `__rami.fillMelds(n)` : pose `n` combinaisons factices sur la table ;
- `__rami.hand(ids)` : donne cette main au joueur 1, à lui de jouer ;
- `__rami.suiteDemo()` : une suite 2 3 joker 5 et le 4 en main, pour choisir le bout du joker ;
- `__rami.emptyDeck()` : paquet vide et remélanges épuisés, la prochaine pioche ouvre le vote ;
- `__rami.say(texte)` : message du joueur 2 dans la discussion ;
- `__rami.swapDemo(n)` : prépare un échange de joker, avec `n` brelans qui peuvent le recevoir.

## Conventions du projet

- **Design system.** MBDS est copié dans `src/ds/mbds/` et ne se modifie jamais à la main. Les surcharges vont dans `src/styles.css` (c'est là, par exemple, que sont déclarées les polices WOFF2 de `src/assets/fonts/`). L'import Google Fonts de MBDS est retiré au build par un petit plugin dans `vite.config.ts`. Les maquettes de référence sont dans `design/*.dc.html`.
- **Ordinateur, téléphone droit et téléphone couché sont trois cibles de référence.** Tout changement d'interface se vérifie dans le navigateur à 1440×1000, à 390×844 et à 844×390 (rendu `flat` de `Table.tsx`, classes `flat__*`, aussi utilisé en plein écran sur ordinateur, agrandi par `zoom`) (pas de défilement horizontal, cibles tactiles de 44 px sur téléphone, main du joueur visible).
- **Textes.** Interface en français, tutoiement, phrases courtes, vocabulaire du jeu : salle, hôte, manche, objectif, suite, brelan, joker, pioche, défausse, achat, poser, fermer le jeu.
- **Règles du jeu.** Avant de coder un changement de règle, reformuler sa compréhension et la faire valider ; ensuite mettre à jour le moteur, les bots, les tests, `REGLES.md` et la fenêtre « Règles » de `src/components/Header.tsx`.
- **Versions.** Chaque version qui change le jeu ajoute une entrée en tête de `RELEASES` dans `src/changelog.ts` (écrite pour les joueurs) et met à jour `version` dans `package.json`.
- **Mise en ligne.** Chaque push sur `main` lance les tests puis publie le site (`.github/workflows/pages.yml`) : ne pas pousser sans accord explicite.
- **Revues de design.** Les critiques et audits Impeccable sont enregistrés dans `.impeccable/` ; `PRODUCT.md` est lu par Impeccable et par les skills design de gstack.

## Deploy Configuration (configured by /setup-deploy)
- Platform: GitHub Pages (via GitHub Actions)
- Production URL: https://micka2000.github.io/rami-71/
- Deploy workflow: .github/workflows/pages.yml
- Deploy status command: gh run list --workflow pages.yml --limit 1 --json headSha,status,conclusion
- Merge method: squash
- Project type: web app
- Post-deploy health check: https://micka2000.github.io/rami-71/

### Custom deploy hooks
- Pre-merge: npm test && npm run build
- Deploy trigger: automatic on push to main
- Deploy status: gh run list --workflow pages.yml --limit 1 --json headSha,status,conclusion
- Health check: https://micka2000.github.io/rami-71/

## Health Stack

- typecheck: npx tsc --noEmit
- test: npx vitest run
