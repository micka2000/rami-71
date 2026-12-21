# Règles de Rami 71

Ce fichier est la référence des règles du jeu, avec tous les cas particuliers. Il décrit ce que
le jeu applique aujourd'hui (v0.7.6), les règles validées par Mamoun, et ce qui reste à trancher.

- Le code qui applique ces règles : `shared/cards.ts` (combinaisons, objectifs) et `shared/game.ts`
  (tour, achat, jokers, fin de manche). Chaque règle validée a son test dans `shared/*.test.ts`.
- La fenêtre « Règles » du jeu (`src/components/Header.tsx`) en est la version courte pour les joueurs :
  la mettre à jour en même temps que ce fichier.

## 1. Matériel et joueurs

- 4 joueurs, qui jouent dans le sens des aiguilles d'une montre.
- 2 jeux de 52 cartes et 4 jokers : 108 cartes. Chaque carte existe donc en deux exemplaires.
- 7 manches. La partie se joue en entier : le total de points le plus bas à la fin de la 7ᵉ manche gagne.

## 2. Les 7 manches et leurs objectifs

| Manche | Objectif | Cartes distribuées | Combinaisons qui peuvent avoir un joker à la pose |
|---|---|---|---|
| 1 | 2 suites | 12 | 1 suite sur 2 (l'autre reste vierge) |
| 2 | 2 brelans, 1 suite | 12 | 1 brelan sur 2 ; la suite reste vierge |
| 3 | 2 suites, 1 brelan | 12 | 1 suite sur 2 ; le brelan reste vierge |
| 4 | 3 suites | 14 | 2 suites sur 3 |
| 5 | 3 brelans, 1 suite | 14 | 2 brelans sur 3 ; la suite reste vierge |
| 6 | 3 suites, 1 brelan | 14 | 2 suites sur 3 ; le brelan reste vierge |
| 7 | 4 suites | 14 | 3 suites sur 4 |

« Vierge » veut dire sans joker. Le détail de la règle des jokers est en section 5.

## 3. Les combinaisons

**Suite**
- 4 cartes ou plus, de la même couleur, qui se suivent.
- L'as se place en bas (A 2 3 4) ou en haut (V D R A), jamais des deux côtés à la fois : une suite
  fait donc 13 cartes au plus.
- Une suite ne peut pas contenir deux fois la même carte (par exemple deux 7♥).

**Brelan**
- 3 ou 4 cartes de la même valeur, toutes de couleurs différentes.
- Deux cartes identiques (par exemple deux 10♠ venus des deux jeux) ne peuvent donc pas être dans le même brelan.

**Joker** : il remplace n'importe quelle carte, dans les limites de la section 5.

## 4. Déroulé d'une manche

1. Le donneur change à chaque manche. Il distribue une carte à la fois, en commençant par le joueur à sa gauche.
2. Une carte est retournée pour commencer la défausse. Le joueur à gauche du donneur joue en premier.
3. À son tour, le joueur :
   1. **pioche** une carte : celle du dessus du paquet, ou celle du dessus de la défausse ;
   2. **pose son objectif** s'il le peut, en une seule fois, avec exactement les combinaisons demandées ;
   3. une fois son objectif posé, **complète** autant de combinaisons de la table qu'il veut,
      les siennes comme celles des autres, ce tour-ci et aux tours suivants ;
   4. **défausse** une carte, ce qui termine son tour.
4. On ne peut pas compléter une combinaison de la table avant d'avoir posé son objectif.
5. On ne pose son objectif qu'une fois par manche.

**Cas particuliers**
- **Un joker ne se défausse pas.** Seule exception : quand il ne reste que des jokers dans la main.
- **Paquet vide** : la défausse est remélangée pour refaire le paquet, sauf sa carte du dessus.
  S'il n'y a vraiment plus aucune carte à piocher, la manche s'arrête sans gagnant et chacun compte ses points.

## 5. Les jokers

Règle validée par Mamoun le 21 décembre 2026.

1. **Un joker au plus par combinaison**, à la pose comme quand on complète une combinaison.
2. **Pour chaque type de l'objectif, une combinaison reste vierge.** Chaque joueur pose au moins
   une suite sans joker (si l'objectif contient des suites) et au moins un brelan sans joker
   (s'il contient des brelans). Le tableau de la section 2 donne le maximum pour chaque manche.
3. **Une combinaison vierge le reste jusqu'à la fin de la manche.** Personne ne peut y ajouter de
   joker, ni son propriétaire ni un autre joueur, tant qu'elle est la seule vierge de son type chez ce joueur.
   On peut toujours y ajouter des cartes normales.
4. **Le joker ajouté plus tard.** Si un joueur a posé plusieurs combinaisons d'un même type sans
   joker, un joueur qui a posé (lui ou un autre) peut ajouter un joker à l'une d'elles, tant
   qu'une autre combinaison de ce type reste vierge chez ce joueur. Dès que le joker est ajouté,
   la dernière combinaison vierge de ce type est protégée.

**Exemples**
- Manche 1 : Léo pose deux suites sans joker. Plus tard, Nadia peut ajouter un joker à l'une ou
  l'autre de ses suites. Ensuite, plus aucun joker ne peut aller chez Léo.
- Manche 2 : la suite de l'objectif est toujours vierge. Elle ne recevra jamais de joker, puisque
  c'est la seule suite de chaque joueur.
- Un joker refusé affiche par exemple : « Cette suite doit rester sans joker jusqu'à la fin de la manche ».

## 6. L'achat

- **3 achats par manche** et par joueur.
- On achète la carte du dessus de la défausse, **hors de son tour**. On la prend avec **1 carte du paquet** en plus.
- **On ne peut plus acheter une fois son objectif posé.**
- On ne peut pas racheter sa propre défausse.
- La carte reste achetable tant qu'elle est sur le dessus de la défausse.

**Comment on achète**
1. Un joueur touche « Je veux acheter ». Sa demande lance un chrono de **12 s**, visible par tous.
2. Pendant ce temps, les autres peuvent se joindre à l'achat ou renoncer.
3. **Le joueur dont c'est le tour est prioritaire.** S'il prend la carte dans la défausse, il l'absorbe
   comme une pioche normale et l'achat est annulé.
4. Sinon, à la fin du chrono et une fois qu'il a pioché dans le paquet, la carte va au demandeur
   **le plus proche dans le sens du tour**, pas au plus rapide.
5. S'il défausse avant la fin du chrono, l'achat est attribué juste avant, pour que la carte ne soit pas recouverte.

**Exemple de Mamoun** : A, B, C et D jouent dans cet ordre. A défausse une carte.
- C et D cliquent sur l'achat, D le premier : c'est **C** qui l'obtient, il est plus proche de B dans le sens du tour.
- Si B veut la carte, il la prend dans la défausse à la place de piocher : il n'a pas besoin de l'acheter,
  l'achat de C et D est annulé, B défausse une autre carte et c'est au tour de C.
- Si B n'en veut pas, la carte va à C ; si C ne l'a pas demandée, à D.

## 7. Fin de manche et points

- La manche se termine dès qu'un joueur **vide sa main** : en défaussant sa dernière carte, ou en
  posant ou complétant avec ses dernières cartes, sans avoir besoin de défausser.
- Chaque joueur compte les cartes qui lui restent en main :

| Cartes | Points |
|---|---|
| 2 à 10 | leur valeur |
| As, Valet, Dame, Roi | 10 |
| Joker | 50 |

- Le gagnant de la manche marque 0. Après la 7ᵉ manche, le total le plus bas gagne la partie ; les égalités sont affichées.

## 8. Option « 45 s par tour »

L'hôte peut activer un chrono de 45 s par tour avant le lancement. À la fin du temps, le jeu pioche
dans le paquet à la place du joueur s'il ne l'a pas fait, puis défausse la dernière carte reçue
(jamais un joker, sauf s'il ne reste que des jokers).

## 9. En attente de validation : l'échange de joker

Demandé par Mamoun, **pas encore dans le jeu**. Aujourd'hui, un joker posé ne bouge plus.

**Ce que j'ai compris (à faire valider)**
- Un joueur pose sur la table la vraie carte que remplace un joker. Le joker libéré ne revient jamais
  dans sa main : il est déplacé tout de suite dans une autre combinaison posée.
- **Dans un brelan** : on remplace le joker par une vraie carte de cette valeur, d'une couleur absente
  du brelan. Le joker va dans un **autre brelan sans joker**, chez le même joueur ou chez un autre.
  Un brelan qui a déjà un joker ne peut pas le recevoir. La règle des combinaisons vierges (section 5)
  doit rester respectée chez chaque joueur.
- **Dans une suite** : le joker ne peut en sortir que si la suite d'origine est **complète de l'As à l'As**
  une fois la vraie carte posée. Il va alors dans une autre suite sans joker, aux mêmes conditions.

**L'exemple de Mamoun** : Nadia a un brelan de 10 avec un joker et un brelan de Dames vierge.
Mamoun place son 10♠ dans le brelan de 10 et déplace le joker dans le brelan de Dames. C'est permis
parce que le brelan de Dames était vierge ; et le brelan de 10 devient vierge à son tour. Le même coup
vers un brelan qui a déjà un joker serait refusé.

**Questions ouvertes**
1. **Qui peut échanger ?** Seulement un joueur qui a posé son objectif ? Plusieurs échanges par tour ?
2. **« De l'As à l'As »** : une suite de 14 cartes (A 2 3 … D R A) ? Le jeu ne l'autorise pas
   aujourd'hui (l'as est en bas ou en haut, 13 cartes au plus) : il faudrait aussi changer cette règle.
3. **Destination** : un joker sorti d'un brelan va-t-il seulement dans un brelan, et un joker sorti d'une
   suite seulement dans une suite ?

Proposition par défaut, la plus stricte : seuls les joueurs posés échangent, plusieurs échanges possibles
dans le même tour, 14 cartes pour « de l'As à l'As », et un joker reste dans le même type de combinaison.

## 10. Autres points à trancher

- **Manche sans fin** : quand plus personne ne peut poser ni compléter, on pioche et on défausse à l'infini,
  puisque la défausse est remélangée. Faut-il arrêter la manche quand le paquet est vide, ou ne remélanger qu'une fois ?
- **Manche 7** (4 suites, donc 16 cartes au moins, avec 14 cartes en main) : impossible de poser sans au moins un achat,
  puisque seul l'achat fait grossir la main.
- Le « minimum de cartes après un achat » mentionné dans la note du design n'est pas appliqué.
