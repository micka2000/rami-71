# Rami 71 · bêta multijoueur

Rami 71 en ligne à 4 joueurs, en temps réel, gratuit et sans serveur.

**Jouer : https://micka2000.github.io/rami-71/**

Implémentation du Claude Design « Rami 71 · Bêta multijoueur » (maquettes dans
`design/`), avec le Mickaël Brousse Design System (MBDS) embarqué dans `src/ds/mbds/`.

## Comment on joue

- **Créer une salle** : ton navigateur devient l'hôte de la partie. Partage le code
  ou le lien ; garde ton onglet ouvert pendant la partie.
- **Rejoindre** : entre le code reçu.
- **Bots** : « Jouer contre des bots » lance une partie solo contre 3 bots ; dans une
  salle, l'hôte peut aussi compléter les places libres avec « Ajouter un bot ».
- **Retirer** : avant le lancement, l'hôte peut retirer n'importe quel joueur de sa salle
  (un bot, la place d'un joueur déconnecté ou un inconnu arrivé par un lien transféré).
- **Clavier** (ordinateur) : P pour piocher, Entrée pour l'action principale, Échap pour
  tout désélectionner, flèches pour parcourir la main.

## Architecture

Pas de serveur à nous : le site est statique (GitHub Pages).

- L'hôte fait tourner la salle (`shared/lobby.ts`) dans son navigateur : c'est lui
  qui vérifie les règles et n'envoie à chaque joueur que sa propre main.
- Les autres joueurs s'y connectent en pair-à-pair (WebRTC via [PeerJS](https://peerjs.com)).
  Le service public gratuit de PeerJS sert seulement à mettre les navigateurs en relation.
- Si l'hôte recharge sa page, la salle reprend (état sauvegardé dans l'onglet) et
  les invités se reconnectent seuls.

```
shared/cards.ts     cartes, suites, brelans, objectifs des 7 manches
shared/game.ts      moteur de partie : actions, scores, vue filtrée par joueur
shared/bot.ts       joueur automatique
shared/lobby.ts     salles, joueurs, bots, sauvegarde ; tourne chez l'hôte
shared/protocol.ts  messages entre joueurs et hôte
shared/hostauth.ts  signature de l'hôte, vérifiée par les invités avant de rejoindre
src/net.ts          connexion pair-à-pair (hôte ou invité)
src/changelog.ts    nouveautés de chaque version, affichées sur l'accueil
src/sound.ts        effets sonores synthétisés
src/screens/        1 · Salon d'attente, 2 · Table de jeu, 3 · Fin de manche
src/ds/             MBDS (recopier depuis le design system, ne pas modifier à la main)
```

## Sécurité et confidentialité

- **Hôte vérifié.** Avant d'envoyer quoi que ce soit, l'invité lance un défi que l'hôte
  signe avec une clé qui ne quitte pas son onglet (ECDSA P-256, `shared/hostauth.ts`).
  L'invité retient cette clé au premier contact et refuse ensuite toute autre : quelqu'un
  qui reprendrait le code d'une salle pendant une absence de l'hôte ne reçoit rien.
- **Invités non fiables.** L'hôte ignore les messages malformés et limite chaque invité à
  20 messages par seconde ; une relance du même joueur au plus toutes les 30 s.
- **Mains privées.** Chaque joueur ne reçoit que sa main ; le journal n'indique jamais une
  carte piochée dans le paquet. Le navigateur de l'hôte, lui, connaît toutes les mains.
- **Adresses IP.** Comme dans tout jeu en pair-à-pair, les joueurs d'une salle peuvent voir
  l'adresse IP des autres quand la connexion est directe. Le service PeerJS la voit, et
  Metered quand le relais sert. Le site n'appelle pas Google Fonts.

## Développement

```bash
npm install
npm run dev     # http://localhost:5173 ; un onglet = un joueur
npm test        # moteur de règles, bots (parties complètes), salles, sécurité
npm run build
```

Chaque push sur `main` lance les tests puis publie sur GitHub Pages
(`.github/workflows/pages.yml`).

## Règles

Toutes les règles, avec les cas particuliers, les exemples et les points encore à trancher,
sont dans **[REGLES.md](REGLES.md)**.

## Limites de la bêta

- L'hôte doit garder son onglet ouvert ; s'il le ferme, la salle disparaît.
- L'hôte reçoit techniquement l'état complet de la partie (mains comprises).
- La connexion est directe entre joueurs quand c'est possible. Quand un réseau la bloque
  (4G/5G, entreprise), un relais TURN (Metered, offre gratuite de 500 Mo par mois) prend
  le relais ; ses identifiants sont fournis au build par les secrets GitHub.
- « Signaler un bug » ouvre une issue GitHub (compte GitHub requis).
