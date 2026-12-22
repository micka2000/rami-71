import type { ReactNode } from 'react';
import { ROUNDS, slotDefs, type CardId } from '../../shared/cards';
import { BUYS_PER_ROUND, TURN_SECONDS } from '../../shared/game';
import { Tabs } from '../ds';
import { MiniRow } from './PlayingCard';

const TABS = [{ label: 'Le jeu' }, { label: 'Manches' }, { label: 'Jokers' }, { label: 'Achats' }, { label: 'Points' }];

type Example = { cards: CardId[]; ok: boolean; note: string };

/** Des cartes, et le verdict du jeu. */
function Examples({ list }: { list: Example[] }) {
  return (
    <ul className="rules__examples">
      {list.map((e) => (
        <li key={e.note} className={e.ok ? 'is-ok' : 'is-no'}>
          <MiniRow ids={e.cards} />
          <span><strong>{e.ok ? 'Permis' : 'Refusé'}</strong> {e.note}</span>
        </li>
      ))}
    </ul>
  );
}

/** Une règle : un titre, une phrase ou deux, et des cartes en exemple. */
function Rule({ title, examples, children }: { title: string; examples?: Example[]; children: ReactNode }) {
  return (
    <section className="rules__rule">
      <h3 className="label">{title}</h3>
      <p>{children}</p>
      {examples && <Examples list={examples} />}
    </section>
  );
}

/** Avant, le geste, après. */
function Change({ from, what, to }: { from: CardId[]; what: string; to: CardId[] }) {
  return (
    <div className="rules__swap">
      <MiniRow ids={from} />
      <span className="rules__what">{what} <span aria-hidden="true">→</span></span>
      <MiniRow ids={to} />
    </div>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

function Game() {
  return (
    <>
      <p className="rules__lead">Vide ta main avant les autres. Après {ROUNDS.length} manches, le total de points le plus bas gagne.</p>
      <h2 className="label rules__part">À ton tour</h2>
      <section className="rules__rule">
        <ol className="rules__steps">
          <li><strong>Pioche</strong> dans le paquet, ou prends la défausse.</li>
          <li><strong>Pose ton objectif</strong> dès que tu l’as, en une seule fois.</li>
          <li><strong>Complète</strong> les combinaisons de toute la table, une fois ton objectif posé.</li>
          <li><strong>Défausse</strong> une carte : ton tour est fini.</li>
        </ol>
      </section>
      <h2 className="label rules__part">Les règles propres au Rami 71</h2>
      <Rule title="La tournante">Au début de chaque manche, aucune carte n’est retournée : la défausse est vide et le paquet est face cachée. Le premier joueur pioche la carte du dessus et il est le seul à la voir. Sa défausse est la première carte visible. Avant elle, personne ne peut acheter.</Rule>
      <Rule title="On commence chacun son tour">Le donneur change à chaque manche, et le joueur suivant commence.</Rule>
      <Rule title="Un objectif imposé">Chaque manche demande des combinaisons précises. Tu les poses toutes d’un coup, ni plus ni moins, et une seule fois par manche. Tes suites peuvent avoir plus de 4 cartes.</Rule>
      <Rule title="Avant de poser">Tu peux acheter des cartes, mais pas toucher aux combinaisons de la table.</Rule>
      <Rule title="Après avoir posé">C’est l’inverse : tu complètes les combinaisons de tout le monde, dès ce tour-ci, mais tu n’achètes plus.</Rule>
      <Rule title="Acheter hors de son tour">La défausse d’un autre t’intéresse ? Tu peux la prendre sans attendre ton tour, avec une carte cachée en plus. {BUYS_PER_ROUND} fois par manche au maximum.</Rule>
      <Rule title="Le joker se déplace">Un joker posé peut changer de combinaison, mais il ne revient jamais dans une main.</Rule>
      <Rule title="Le vote">Quand le paquet s’est vidé deux fois, la table décide : arrêter la manche ou continuer.</Rule>
      <Rule title="Le chrono, si l’hôte l’active">{TURN_SECONDS} s par tour. Au bout du temps, le jeu pioche et défausse à ta place. Si un joueur se déconnecte, l’hôte peut aussi passer son tour.</Rule>

      <h2 className="label rules__part">Les combinaisons</h2>
      <Rule title="Une suite" examples={[
        { cards: ['5H.0', '6H.0', '7H.0', '8H.0'], ok: true, note: 'quatre cœurs qui se suivent' },
        { cards: ['JS.0', 'QS.0', 'KS.0', 'AS.0'], ok: true, note: 'l’as va en haut, ou en bas avant le 2' },
        { cards: ['QC.0', 'KC.0', 'AC.0', '2C.0'], ok: false, note: 'on ne tourne pas autour de l’as' },
      ]}>4 cartes ou plus qui se suivent, de la même couleur. La plus longue va de l’as à l’as : 14 cartes.</Rule>
      <Rule title="Un brelan" examples={[
        { cards: ['9S.0', '9H.0', '9D.0'], ok: true, note: 'trois 9 de couleurs différentes' },
        { cards: ['9S.0', '9S.1', '9D.0'], ok: false, note: 'deux fois le 9♠' },
      ]}>3 ou 4 cartes de même valeur, toutes de couleurs différentes. On joue avec deux jeux : chaque carte existe en double.</Rule>
    </>
  );
}

function Rounds({ current }: { current: number | null }) {
  return (
    <>
      <p className="rules__lead">Chaque manche a son objectif. Il faut poser exactement ces combinaisons, avec au plus le nombre de jokers indiqué.</p>
      <ol className="rules__rounds">
        {ROUNDS.map((r, i) => {
          const jokers = slotDefs(r).filter((s) => s.joker).length;
          return (
            <li key={i} aria-current={i === current ? 'step' : undefined}>
              <span className="label rules__num">{i + 1}</span>
              <span className="rules__goal"><strong>{r.goal}</strong>{i === current && <span className="rules__now">En cours</span>}</span>
              <span className="rules__meta">{r.cards} cartes · {plural(jokers, 'joker')}</span>
            </li>
          );
        })}
      </ol>
      <Rule title="La manche 7">4 suites demandent 16 cartes, et tu en reçois 14 : il faut acheter au moins une fois.</Rule>
    </>
  );
}

/** Les combinaisons de la manche qui peuvent avoir un joker, par type. */
function jokerRoom(r: (typeof ROUNDS)[number]) {
  const line = (n: number, one: string, many: string) => n === 0 ? null : n === 1 ? `${one} : aucun` : `${many} : ${n - 1} sur ${n}`;
  return [line(r.suites, 'suite', 'suites'), line(r.brelans, 'brelan', 'brelans')].filter(Boolean).join(' · ');
}

function Jokers({ current }: { current: number | null }) {
  return (
    <>
      <p className="rules__lead">Il y a 4 jokers dans le paquet. Un joker remplace n’importe quelle carte, mais il coûte 50 points s’il te reste en main.</p>

      <h2 className="label rules__part">Quand tu poses</h2>
      <Rule title="Un seul par combinaison" examples={[
        { cards: ['5C.0', 'JK.1', '7C.0', '8C.0'], ok: true, note: 'il remplace le 6♣' },
        { cards: ['5C.0', 'JK.1', 'JK.2', '8C.0'], ok: false, note: 'deux jokers ensemble' },
      ]}>Dans une suite comme dans un brelan, à la pose et jusqu’à la fin de la manche.</Rule>
      <section className="rules__rule">
        <h3 className="label">Une combinaison sans joker par type</h3>
        <p>Parmi tes suites, l’une n’a pas de joker. Parmi tes brelans, l’un n’en a pas non plus. S’il n’y a qu’une suite ou qu’un brelan à poser, il est donc toujours sans joker.</p>
        <p className="rules__note">Combinaisons qui peuvent avoir un joker, manche par manche :</p>
        <ol className="rules__rounds">
          {ROUNDS.map((r, i) => (
            <li key={i} aria-current={i === current ? 'step' : undefined}>
              <span className="label rules__num">{i + 1}</span>
              <span className="rules__goal">{jokerRoom(r)}</span>
            </li>
          ))}
        </ol>
      </section>
      <Rule title="Choisis son bout">Si le joker est au bout de ta suite, tu choisis lequel : avec 5 6 7, il est le 4 ou le 8. Ensuite, il garde ce côté.</Rule>

      <h2 className="label rules__part">Ajouter un joker de ta main</h2>
      <Rule title="Où tu peux le mettre">Objectif posé, à ton tour, sur une combinaison sans joker, chez toi ou chez un autre. Il faut que son propriétaire garde une autre combinaison du même type sans joker.</Rule>
      <Rule title="Exemple">Ana a posé 2 suites sans joker. Tu peux en ajouter un à l’une des deux. Après ça, l’autre est protégée : plus personne ne peut y mettre de joker.</Rule>

      <h2 className="label rules__part">Déplacer un joker de la table</h2>
      <section className="rules__rule">
        <h3 className="label">Comment ça marche</h3>
        <p>Objectif posé, à ton tour, après avoir pioché. Ta vraie carte prend la place du joker, et le joker part aussitôt dans une autre combinaison. Il ne vient jamais dans ta main.</p>
        <Change from={['10H.0', '10C.0', 'JK.1']} what="ton 10♠" to={['10H.0', '10C.0', '10S.0']} />
        <Change from={['QS.0', 'QH.0', 'QC.0']} what="le joker" to={['QS.0', 'QH.0', 'QC.0', 'JK.1']} />
      </section>
      <section className="rules__rule">
        <h3 className="label">Les conditions</h3>
        <ul className="rules__list">
          <li><strong>Même type :</strong> d’un brelan vers un brelan, d’une suite vers une suite.</li>
          <li><strong>De la place :</strong> la combinaison d’arrivée n’a pas de joker, et un brelan de 4 cartes est plein.</li>
          <li><strong>Une combinaison protégée le reste :</strong> son propriétaire doit en garder une du même type sans joker. Celle que le joker quitte compte.</li>
          <li><strong>D’une suite :</strong> il n’en sort que si ta carte la complète de l’as à l’as, soit 14 cartes.</li>
        </ul>
      </section>
      <Rule title="S’il n’a nulle part où aller">Il ne bouge pas, même si tu as la carte qu’il remplace.</Rule>
      <Rule title="Plusieurs fois par tour">Tu peux déplacer autant de jokers que tu veux pendant ton tour.</Rule>

      <h2 className="label rules__part">Sa place dans une suite</h2>
      <section className="rules__rule">
        <h3 className="label">Au bout : il avance</h3>
        <p>Ajoute la carte qu’il remplace, et il prend la suivante, du même côté. Ici, il passe du 5 au 6.</p>
        <Change from={['2D.0', '3D.0', '4D.0', 'JK.2']} what="ton 5♦" to={['2D.0', '3D.0', '4D.0', '5D.0', 'JK.2']} />
      </section>
      <section className="rules__rule">
        <h3 className="label">Arrivé à l’as : il change de côté</h3>
        <p>Il ne peut pas aller plus loin que l’as. Si ta carte prend sa place à l’as, il passe à l’autre bout.</p>
        <Change from={['JH.0', 'QH.0', 'KH.0', 'JK.3']} what="ton as♥" to={['JK.3', 'JH.0', 'QH.0', 'KH.0', 'AH.0']} />
      </section>
      <section className="rules__rule">
        <h3 className="label">Au milieu : tu choisis</h3>
        <p>Si ta carte prend sa place, tu choisis son bout. Ici, il peut devenir le 6 ou l’as.</p>
        <Change from={['2H.0', '3H.0', 'JK.1', '5H.0']} what="ton 4♥, joker en 6" to={['2H.0', '3H.0', '4H.0', '5H.0', 'JK.1']} />
        <Change from={['2H.0', '3H.0', 'JK.1', '5H.0']} what="ton 4♥, joker en as" to={['JK.1', '2H.0', '3H.0', '4H.0', '5H.0']} />
      </section>

      <h2 className="label rules__part">Défausser et finir</h2>
      <Rule title="Un joker ne se défausse pas">Sauf s’il ne te reste que des jokers en main.</Rule>
    </>
  );
}

function Buying() {
  return (
    <>
      <p className="rules__lead">Tu veux la défausse, mais ce n’est pas ton tour ? Achète-la.</p>
      <section className="rules__rule">
        <h3 className="label">Comment ça marche</h3>
        <ol className="rules__steps">
          <li>Touche <strong>Acheter</strong>. Un chrono de 12 s laisse les autres se joindre.</li>
          <li>Le joueur dont c’est le tour passe d’abord : s’il prend la carte, l’achat est annulé.</li>
          <li>Sinon, elle va au plus proche dans l’ordre du tour, pas au plus rapide.</li>
        </ol>
      </section>
      <Rule title="Exemple">Ana défausse. C’est au tour de Bob, puis de Chloé, puis de David. David demande la carte en premier, Chloé ensuite. Si Bob n’en veut pas, elle va à Chloé : elle joue juste après Bob.</Rule>
      <Rule title="Ce que ça coûte">Tu prends aussi une carte cachée du paquet : 2 cartes de plus en main.</Rule>
      <Rule title="Les limites">{BUYS_PER_ROUND} achats par manche, et plus aucun une fois ton objectif posé. Tu ne peux pas racheter ta propre défausse.</Rule>
    </>
  );
}

function Points() {
  return (
    <>
      <p className="rules__lead">La manche s’arrête dès qu’un joueur vide sa main. Les autres comptent ce qui leur reste.</p>
      <dl className="rules__points">
        <div><dt>2 à 9</dt><dd>leur valeur</dd></div>
        <div><dt>10, valet, dame, roi, as</dt><dd>10 pts</dd></div>
        <div><dt>Joker</dt><dd>50 pts</dd></div>
      </dl>
      <section className="rules__rule">
        <h3 className="label">Exemple</h3>
        <MiniRow ids={['7C.0', 'KH.0', 'AD.0', 'JK.1']} />
        <p>7 + 10 + 10 + 50 = <strong>77 pts</strong>. Un joker gardé en main coûte cher.</p>
      </section>
      <Rule title="Finir sans défausser">Tu peux aussi vider ta main en posant ou en complétant : pas besoin d’une dernière carte à défausser.</Rule>
      <Rule title="Paquet vide">La défausse est remélangée une fois. S’il se vide de nouveau, la table vote : arrêter ou continuer. La majorité l’emporte, une égalité arrête la manche. Les bots ne votent pas.</Rule>
      <Rule title="Plus personne ne peut finir">La manche s’arrête toute seule et chacun compte ses points.</Rule>
      <details className="rules__more">
        <summary className="label">Confidentialité</summary>
        <p>En ligne, les navigateurs se connectent directement entre eux quand c’est possible ; comme dans tout jeu en pair-à-pair, les joueurs d’une salle peuvent alors voir l’adresse IP des autres. Le service de mise en relation (PeerJS) la voit aussi, et le relais (Metered) quand il sert. Aucun compte, aucune donnée de partie conservée en dehors des navigateurs.</p>
      </details>
    </>
  );
}

/** Les règles, en cinq onglets. `round` : la manche en cours, mise en avant. */
export function Rules({ tab, onTab, round, alert }: { tab: number; onTab: (i: number) => void; round: number | null; alert: string | null }) {
  const pages = [<Game />, <Rounds current={round} />, <Jokers current={round} />, <Buying />, <Points />];
  return (
    <div className="rules">
      <Tabs variant="primary" label="Règles" tabs={TABS} active={tab} onChange={onTab} />
      {alert && <p className="label rules-alert" role="status">{alert} : ferme les règles pour jouer.</p>}
      <div key={tab} className="rules__page sm" tabIndex={0} role="group" aria-label={TABS[tab].label}>{pages[tab]}</div>
    </div>
  );
}
