# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Grand public, dès la bêta : n'importe quel joueur de Rami 71 qui veut une table en ligne. Un inconnu doit pouvoir arriver par un lien, comprendre et jouer sans que personne ne lui explique ni l'interface ni le déroulé d'une manche.

Situation principale : une partie à 4 en temps réel, sur ordinateur comme sur téléphone. Les deux sont des expériences de référence : chaque écran se vérifie aux deux tailles (1440×1000 et 390×844).

Tâches pendant une partie : créer ou rejoindre une salle, attendre les autres, lire son objectif de manche, piocher, préparer et poser ses combinaisons, acheter, défausser, suivre les scores entre les manches.

## Product Purpose

Type de projet : application web, jeu de cartes multijoueur en temps réel (domaine : jeux de cartes et de société en ligne).

Permettre de jouer au Rami 71 en ligne, à plusieurs et en temps réel, sans compte ni installation. Le succès, c'est que les parties aient lieu et qu'on revienne y jouer. Ce n'est ni une vitrine ni une plateforme à faire grandir pour l'instant.

## Positioning

- Les règles propres au Rami 71 sont jouées telles quelles : 7 manches à objectifs (suites et brelans), 2 jeux + jokers, 3 achats par manche, total le plus bas gagnant.
- Gratuit, sans compte, sans installation : un code de salle ou un lien suffit.
- Sans serveur : le navigateur de l'hôte fait tourner la partie, les autres s'y connectent en pair-à-pair. C'est ce qui rend l'hébergement gratuit (GitHub Pages).
- Des bots permettent de jouer ou de s'entraîner seul, ou de compléter une table.

## Operating Context

- Parties de 4 joueurs, 7 manches enchaînées, avec un écran de scores entre chaque manche.
- L'hôte doit garder son onglet ouvert pendant toute la partie.
- Les joueurs se retrouvent par un code de salle (RMI-XXXX) ou un lien partagé par message.
- Une discussion texte et un journal en direct sont sur la table.

## Capabilities and Constraints

- Écrans : 1 · Salon d'attente, 2 · Table de jeu, 3 · Fin de manche (et de partie), avec un en-tête partagé.
- Thème : clair uniquement pour la bêta (tapis bleu sur fond papier) ; le thème sombre de MBDS n'est pas activé.
- Polices : servies en WOFF2 allégées depuis `src/assets/fonts/` et déclarées dans `src/styles.css`, sans modifier MBDS.
- Règle optionnelle de salle : 45 s par tour. Les autres règles sont fixes en v0.1.
- Terminologie à garder : salle, hôte, manche, objectif, suite, brelan, joker, pioche, défausse, achat, poser, fermer le jeu.
- Limites connues : l'hôte reçoit techniquement toutes les mains ; certains réseaux fermés peuvent bloquer la connexion pair-à-pair ; si l'hôte ferme son onglet, la salle disparaît.
- Décisions ouvertes (non tranchées, ne pas inventer) :
  - manche 7 « 4 suites » : 16 cartes nécessaires pour 15 en main, donc un achat devient obligatoire ;
  - « minimum de cartes après un achat » mentionné dans le design, non appliqué ;
  - une combinaison doit compter plus de cartes naturelles que de jokers (hypothèse) ;
  - on ne rachète pas sa propre défausse (hypothèse) ;
  - pas de remplacement d'un joker posé (hypothèse).

## Brand Commitments

- Nom : Rami 71, avec la marque « 71 » ; statut Bêta affiché.
- Identité visuelle : Mickaël Brousse Design System (MBDS), copié tel quel dans `src/ds/mbds/` et à ne pas modifier à la main. Le design de référence est le Claude Design « Rami 71 · Bêta multijoueur » (maquettes dans `design/`).
- Voix : français, tutoiement, phrases courtes et directes.

## Evidence on Hand

- Maquettes du design de référence : `design/*.dc.html`.
- Aucun témoignage, chiffre d'usage, classement ni retour de joueurs pour l'instant : ne pas en inventer.

## Product Principles

1. Un inconnu doit pouvoir jouer sans explication : chaque état de la table dit ce qu'on peut faire maintenant et pourquoi une action est indisponible.
2. Les règles du Rami 71 priment : ne rien simplifier ni ajouter sans validation, et signaler les points de règle non tranchés plutôt que les inventer.
3. Zéro friction d'entrée : pas de compte, pas d'installation, un lien suffit.
4. La partie avant tout : l'interface s'efface derrière la table, les cartes et le tour en cours.
5. Gratuit à faire tourner : aucune fonctionnalité qui impose un serveur payant sans décision explicite.
