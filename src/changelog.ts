/** Journal des versions, écrit pour les joueurs. La plus récente en premier. */
export interface Release {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const RELEASES: Release[] = [
  {
    version: '1.0.3',
    date: '22 déc. 2026',
    title: 'Des boutons plus faciles à toucher',
    changes: [
      'Sur téléphone, les boutons du bord s’éloignent des coins et de la barre d’état, où l’appareil garde certaines touches pour lui.',
      'Toute la surface des boutons ronds répond, et la croix des fenêtres est plus facile à toucher.',
    ],
  },
  {
    version: '1.0.2',
    date: '22 déc. 2026',
    title: 'La discussion ne bloque plus la partie',
    changes: [
      'Une longue discussion pouvait couper un invité de la partie : ses boutons ne répondaient plus. C’est corrigé.',
      'Un message s’affiche quelques secondes à côté du nom de son auteur, sans ouvrir le menu.',
      'Sur téléphone et tablette, le champ reste au-dessus du clavier, qui se replie après l’envoi.',
    ],
  },
  {
    version: '1.0.1',
    date: '22 déc. 2026',
    title: 'Mieux sur tablette',
    changes: [
      'Sur iPad, une animation montre comment ajouter Rami 71 à ton écran d’accueil.',
      'Le bouton plein écran apparaît aussi sur les tablettes où le navigateur ne sait pas masquer ses barres : la table passe en grand quand même.',
    ],
  },
  {
    version: '1.0.0',
    date: '22 déc. 2026',
    title: 'Rami 71, première version officielle',
    changes: [
      'Un nouvel accueil : le jeu distribue les cartes pendant que tu t’installes.',
      'En fenêtre sur ordinateur et sur tablette : une nouvelle table ronde, adaptée à la taille de l’écran, avec les combinaisons à côté de chaque joueur.',
      'En fenêtre, le menu s’ouvre à côté de la table : elle se décale, et tu continues de jouer avec les scores ou les messages sous les yeux.',
      'Téléphone droit : une ligne par joueur, ta main sur deux rangées et les boutons sous le pouce. Plus rien ne défile.',
      'Les cartes bougent : piocher, prendre, acheter, défausser et poser se voient à toute la table.',
      'Sur téléphone, un bouton pour ajouter Rami 71 à ton écran d’accueil. Sur iPhone, une animation montre les étapes.',
      'Le logo, les boutons et les fenêtres prennent la couleur de ton tapis.',
      'La salle d’attente est plus claire : le code, les places et le bouton pour partager le lien.',
    ],
  },
  {
    version: '0.22.0',
    date: '22 déc. 2026',
    title: 'Un nouveau menu',
    changes: [
      'Téléphone couché et plein écran : le menu prend la couleur de ton tapis, avec ses onglets sur le côté.',
      'Ton total en grand, les écarts en barres, et les achats et les poses mis en avant dans le journal.',
      '« Quitter » reste visible en haut du menu. Le son, le tri et le tapis ont leur onglet Réglages.',
    ],
  },
  {
    version: '0.21.0',
    date: '22 déc. 2026',
    title: 'Des règles plus claires',
    changes: [
      'Les règles tiennent en cinq onglets : le jeu, les manches, les jokers, les achats et les points.',
      'La tournante et les autres règles propres au Rami 71 ont leur partie, et chaque cas du joker est expliqué.',
      'De vraies cartes montrent ce qui est permis et ce qui est refusé, et la manche en cours est mise en avant.',
    ],
  },
  {
    version: '0.20.0',
    date: '22 déc. 2026',
    title: 'Fin de paquet et prénoms',
    changes: [
      'Paquet vide : la défausse est remélangée une seule fois. S’il se vide de nouveau, la table vote.',
      'Deux joueurs du même prénom se distinguent : le deuxième devient « Ana 2 ».',
      'Les fenêtres « Quitter » et « Règles » s’affichent de nouveau devant la table.',
    ],
  },
  {
    version: '0.19.1',
    date: '22 déc. 2026',
    title: 'Finitions et sécurité',
    changes: [
      'Téléphone couché, les messages ne cachent plus les noms des adversaires, et les objectifs de quatre combinaisons se voient en entier.',
      'Téléphone droit, une petite main reste sur une seule rangée.',
      'L’hôte résiste mieux aux messages piégés d’un joueur mal intentionné.',
    ],
  },
  {
    version: '0.19.0',
    date: '22 déc. 2026',
    title: 'Des cartes assorties au tapis',
    changes: ['Les valets, dames et rois, ainsi que le dos des cartes, prennent la couleur de ton tapis.'],
  },
  {
    version: '0.18.2',
    date: '22 déc. 2026',
    title: 'Le son revient',
    changes: ['Sur téléphone, le son se débloque à la première touche, et revient après un appel ou un écran verrouillé.', 'Téléphone couché : la flèche et son panneau disparaissent. Les boutons sont toujours au-dessus de ta main.'],
  },
  {
    version: '0.18.1',
    date: '22 déc. 2026',
    title: 'Des boutons plus réactifs',
    changes: ['Sur téléphone, les boutons répondent dès que tu lèves le doigt, sans deuxième touche. Le menu s’ouvre aussi plus vite.', 'Au changement de joueur, les boutons, la pioche et ta main ne bougent plus. Une touche faite pile à ce moment-là ne lance plus la mauvaise action.', 'Le menu reste ouvert quand ton tour commence : il te prévient en haut.', 'Téléphone couché, plus de bande claire au bord de l’écran.'],
  },
  {
    version: '0.18.0',
    date: '22 déc. 2026',
    title: 'Les gestes',
    changes: ['Tape sur la table, applaudis, proteste, presse un joueur ou souffle : le bouton est en haut, et toute la table voit et entend ton geste.', '« Couper » masque les gestes des autres, sans toucher aux autres sons.'],
  },
  {
    version: '0.17.0',
    date: '22 déc. 2026',
    title: 'De vrais sons de cartes',
    changes: ['Nouveaux sons pour piocher, défausser, poser, acheter, gagner et quand c’est ton tour.', 'Un son signale maintenant un coup refusé.'],
  },
  {
    version: '0.16.0',
    date: '22 déc. 2026',
    title: 'La règle de la tournante',
    changes: ['Au début de chaque manche, aucune carte n’est retournée : le premier joueur pioche dans le paquet et il est le seul à voir sa carte.', 'La première carte visible, à prendre ou à acheter, est la défausse du premier joueur.'],
  },
  {
    version: '0.15.3',
    date: '22 déc. 2026',
    title: 'Tout l’écran sur iPhone',
    changes: ['iPhone couché : le menu, les boutons et les cartes vont jusqu’au bord, sauf du côté de l’encoche.'],
  },
  {
    version: '0.15.2',
    date: '22 déc. 2026',
    title: 'Toujours la dernière version',
    changes: ['Ouvert depuis l’écran d’accueil du téléphone, le jeu passe tout seul à la dernière version, jamais pendant une partie.'],
  },
  {
    version: '0.15.1',
    date: '22 déc. 2026',
    title: 'Des salles mieux protégées',
    changes: ['Un invité mal intentionné ne peut plus effacer la partie, prendre plusieurs places ni se faire passer pour l’hôte.', 'Toute la table doit recharger la page avant de jouer.'],
  },
  {
    version: '0.15.0',
    date: '22 déc. 2026',
    title: 'Une absence ne bloque plus la table',
    changes: ['Si c’est le tour d’un joueur déconnecté, l’hôte peut le passer : le jeu pioche puis défausse à sa place.'],
  },
  {
    version: '0.14.0',
    date: '22 déc. 2026',
    title: 'Choisis ton tapis',
    changes: ['Quatre couleurs de tapis : bleu, vert billard, bordeaux ou nuit. Chacun choisit la sienne, avant de jouer ou pendant la partie.', 'Sur ordinateur, ta main reste visible même quand la fenêtre est peu haute.', 'Sur téléphone, la pioche et la défausse ne passent plus sous ta main.'],
  },
  {
    version: '0.13.1',
    date: '22 déc. 2026',
    title: 'Parties en ligne plus solides',
    changes: ['Une courte coupure du réseau chez l’hôte n’efface plus la partie.', 'Un joueur qui perd sa connexion est signalé en une vingtaine de secondes : l’hôte peut lancer la manche suivante sans lui.', 'Les décomptes sont justes, même si l’heure de ton appareil est décalée.'],
  },
  {
    version: '0.13.0',
    date: '22 déc. 2026',
    title: 'Le joker et la fin de manche',
    changes: ['Ranger ses cartes est plus fluide sur téléphone.', 'Dans une suite, tu choisis le bout où va le joker. Ensuite, il continue dans le même sens jusqu’à l’as.', 'Quand plus personne ne peut finir, la manche s’arrête et on compte les points.', 'La défausse est remélangée deux fois au plus. Ensuite, la table vote : arrêter ou continuer.', 'Le bouton dit maintenant « Déplacer le joker » : il ne vient jamais dans ta main, il va dans une autre combinaison du même type.'],
  },
  {
    version: '0.12.2',
    date: '22 déc. 2026',
    title: 'Des gestes plus sûrs',
    changes: ['Toucher une carte la choisit même si ton doigt bouge un peu, et la faire glisser ne la choisit plus par erreur.', 'Menu ouvert, le clavier ne joue plus de coup derrière.', 'Tourner le téléphone garde le message que tu écris.', 'Le bouton Plein écran est aussi là quand le jeu est installé, si ton navigateur le permet.'],
  },
  {
    version: '0.12.1',
    date: '22 déc. 2026',
    title: 'Noir, rouge, noir, rouge',
    changes: ['Le tri par couleur alterne toujours les noires et les rouges, même quand il te manque une couleur.'],
  },
  {
    version: '0.12.0',
    date: '21 déc. 2026',
    title: 'Range tes cartes toi-même',
    changes: ['Glisse une carte pour la mettre où tu veux dans ta main, à la souris ou au doigt. Au clavier : Maj et les flèches.', 'Ton ordre est gardé : les cartes piochées arrivent à droite. Les tris par couleur et par valeur restent là quand tu en as besoin.'],
  },
  {
    version: '0.11.0',
    date: '21 déc. 2026',
    title: 'Le plein écran sur ordinateur',
    changes: ['En plein écran, la table prend la même vue que sur un téléphone couché, agrandie : tes cartes sur toute la largeur, les boutons juste au-dessus, le reste dans le menu.', 'Échap pour revenir à la vue habituelle, sans perdre les cartes choisies.'],
  },
  {
    version: '0.10.1',
    date: '21 déc. 2026',
    title: 'Nouveau logo',
    changes: ['Le « 71 » change de tête, avec un pique entre les deux chiffres : en haut de page, dans l’onglet et sur l’écran d’accueil du téléphone.'],
  },
  {
    version: '0.10.0',
    date: '21 déc. 2026',
    title: 'Un jeu de cartes à nous',
    changes: [
      'Nouvelles cartes : valets, dames et rois dessinés, joker étoilé et dos à motif, sur tous les écrans.',
      'Téléphone couché : la colonne de droite se replie. Les boutons se posent au-dessus de ta main, qui prend toute la largeur. La flèche en haut à droite la déplie.',
      'Le menu devient un volet : scores manche par manche, journal, discussion, et les réglages toujours en bas.',
    ],
  },
  {
    version: '0.9.0',
    date: '21 déc. 2026',
    title: 'Le téléphone couché',
    changes: [
      'Tourne ton téléphone : la table, ta main et les boutons tiennent tous à l’écran, sans défiler.',
      'Scores, journal, discussion, règles et tri de la main sont dans le menu, en haut à droite. Un point signale un nouveau message.',
      'Un bouton « Plein écran » masque les barres du navigateur, sur téléphone comme sur ordinateur. Sur iPhone, il explique comment ajouter le jeu à l’écran d’accueil.',
    ],
  },
  {
    version: '0.8.0',
    date: '21 déc. 2026',
    title: 'L’échange de joker',
    changes: [
      'Objectif posé, à ton tour : ta vraie carte peut prendre la place d’un joker de la table. Choisis la carte, touche la combinaison, puis « Échanger le joker ».',
      'Le joker va aussitôt dans une autre combinaison sans joker, du même type : brelan vers brelan, suite vers suite.',
      'Une suite peut aller de l’as à l’as, soit 14 cartes. C’est la seule dont un joker peut sortir.',
      'Les bots échangent aussi les jokers.',
    ],
  },
  {
    version: '0.7.7',
    date: '21 déc. 2026',
    title: 'Une table plus lisible',
    changes: [
      'Sur téléphone, le coût d’un achat s’affiche en premier : une carte cachée en plus, et tes achats restants.',
      'Le nombre de combinaisons posées est indiqué, et tu vois à qui est chacune.',
      'Le joueur d’en face a le même cadre que les autres.',
      'Classement mieux aligné et « Détail » plus facile à toucher sur téléphone.',
    ],
  },
  {
    version: '0.7.6',
    date: '21 déc. 2026',
    title: 'Plus rapide, sans Google',
    changes: [
      'Le site n’appelle plus Google Fonts : la page s’affiche un peu plus vite et ton adresse IP n’est plus envoyée à Google.',
    ],
  },
  {
    version: '0.7.5',
    date: '21 déc. 2026',
    title: 'Retour à la connexion directe',
    changes: [
      'Les parties en ligne se connectent de nouveau directement entre joueurs ; le relais ne sert que si ton réseau bloque la connexion (4G/5G, travail). Son quota gratuit est trop petit pour toutes les parties.',
      'Conséquence : comme dans tout jeu en pair-à-pair, les joueurs d’une salle peuvent voir l’adresse IP des autres. La ligne « Confidentialité » des règles le dit.',
      'La vérification de l’hôte avant de rejoindre une salle reste en place.',
    ],
  },
  {
    version: '0.7.4',
    date: '21 déc. 2026',
    title: 'Ton adresse IP reste privée',
    changes: [
      'En ligne, la partie passe par un relais : les autres joueurs ne voient plus ton adresse IP.',
      'Avant de rejoindre, ton navigateur vérifie que c’est bien l’hôte de ta salle qui répond. Personne ne peut se faire passer pour lui et prendre ta place.',
      'Une ligne « Confidentialité » dans les règles explique qui voit quoi.',
    ],
  },
  {
    version: '0.7.3',
    date: '21 déc. 2026',
    title: 'Une salle mieux protégée',
    changes: [
      'Avant le lancement, l’hôte peut retirer n’importe quel joueur de sa salle, par exemple un inconnu arrivé par un lien transféré.',
      'Un joueur ne peut plus inonder la partie de messages ni relancer quelqu’un en boucle : l’hôte reste fluide.',
      'Les messages de refus s’affichent avec une icône d’information au lieu d’une coche.',
    ],
  },
  {
    version: '0.7.2',
    date: '21 déc. 2026',
    title: 'Plus de place bloquée dans la salle',
    changes: [
      'Si un joueur se déconnecte avant le lancement, l’hôte peut maintenant libérer sa place avec « Retirer ».',
      'Les annonces, comme le début d’une manche, restent affichées le temps de les lire.',
    ],
  },
  {
    version: '0.7.1',
    date: '21 déc. 2026',
    title: 'Plus confortable au doigt',
    changes: [
      'Sur téléphone, tous les boutons et onglets font au moins 44 px : plus de mauvais clic.',
      'Toute la ligne du chrono se touche pour l’activer.',
      'Les petits textes d’aide sont plus lisibles.',
      'La table se met à jour moins souvent quand rien ne bouge : moins de batterie consommée.',
    ],
  },
  {
    version: '0.7',
    date: '21 déc. 2026',
    title: 'Des sons, et un vrai écran de fin',
    changes: [
      'Effets sonores : pioche, défausse, pose, achat, ton tour et fin de manche. Un bouton les coupe.',
      'Les combinaisons posées défilent dans leur propre zone : la table ne grandit plus, ta main ne bouge plus et tu n’as plus à faire défiler la page pour jouer.',
      'Sur téléphone, ta main reste toujours visible au-dessus des boutons, même quand la table se remplit.',
      'Fin de manche : le classement, ce que tu as marqué et ta place, en une phrase.',
      'Fin de partie : un classement final, et « Rejouer avec cette table » pour l’hôte.',
      'On voit qui n’est pas encore prêt. Si un joueur s’est déconnecté, l’hôte peut lancer sans lui.',
      'Le bouton « Retour au salon » qui fermait la salle pour tout le monde a disparu : « Quitter » demande toujours confirmation.',
      'Chaque nouvelle manche est annoncée avec son objectif.',
      'Le jeu se charge plus vite : les polices pèsent 6 fois moins lourd.',
      'Après avoir quitté une salle, le lien d’invitation ne t’y renvoie plus.',
    ],
  },
  {
    version: '0.6',
    date: '21 déc. 2026',
    title: 'Un salon plus clair',
    changes: [
      'La salle d’attente a son propre écran : l’hôte ne peut plus la remplacer par erreur.',
      'Invité par un lien ? Un seul bouton « Rejoindre la salle », le code est déjà rempli.',
      'Le lien d’invitation reste affiché, et « Compléter avec des bots » remplit la table en un geste.',
      'Le salon dit ce qui manque pour lancer la partie, et l’onglet affiche le nombre de joueurs prêts.',
      'Une fois ton objectif posé, tu ne peux plus acheter.',
      'Dans une suite préparée, le joker se range à la place de la carte qu’il remplace.',
      'La partie contre les bots marche même sans réseau.',
    ],
  },
  {
    version: '0.5',
    date: '21 déc. 2026',
    title: 'Une table plus lisible',
    changes: [
      'Tu sais si tu as gagné un achat, ou pourquoi il t’a échappé.',
      'Tes combinaisons préparées restent visibles au-dessus de ta main.',
      'Le double-clic ne défausse qu’une carte déjà sélectionnée.',
      'Sur téléphone, ta main tient sur deux rangées de cartes faciles à toucher.',
      'Les messages disent précisément pourquoi une combinaison ne passe pas.',
      'Journal complet à la demande, raccourcis clavier affichés dans les boutons.',
    ],
  },
  {
    version: '0.4',
    date: '21 déc. 2026',
    title: 'Les achats comme à la maison',
    changes: [
      '« Je veux acheter » lance un chrono de 12 s pour que les autres se joignent.',
      'La carte va au plus proche dans l’ordre du tour, pas au plus rapide.',
      'Le joueur dont c’est le tour reste prioritaire : s’il prend la carte, l’achat est annulé.',
      'Si l’hôte passe sur une autre appli, la partie se met en pause et reprend à son retour.',
      'Les bots jouent plus lentement : tu as le temps de voir leurs coups et d’acheter.',
    ],
  },
  {
    version: '0.3',
    date: '21 déc. 2026',
    title: 'La règle des jokers',
    changes: [
      'Un seul joker par combinaison.',
      'Pour chaque type de l’objectif, une combinaison reste sans joker jusqu’à la fin de la manche.',
    ],
  },
  {
    version: '0.2',
    date: '21 déc. 2026',
    title: 'Jouable sur téléphone',
    changes: [
      'Rejoindre depuis un téléphone, y compris en 4G et 5G.',
      'Une barre d’action toujours visible dit quoi faire à ton tour.',
      'Une bulle montre le dernier coup de chaque adversaire.',
      'Reconnexion automatique quand tu reviens dans le navigateur.',
    ],
  },
  {
    version: '0.1',
    date: '21 déc. 2026',
    title: 'Première bêta',
    changes: [
      'Parties à 4 en ligne, sans compte ni installation.',
      'Les 7 manches du Rami 71, avec leurs objectifs et 3 achats par manche.',
      'Des bots pour compléter la table ou jouer seul.',
    ],
  },
];

export const VERSION = RELEASES[0].version;
