import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageFrame } from '../shared/pageFrame';
import { AccountContext } from '../shared/accountContext';
import { getPlayerLabel } from '../shared/playerLabel';
import { PlayAgainLink } from '../shared/playAgainLink';
import './loser.css';

export function Loser() {
  const { state } = useLocation();
  const { accountName } = React.useContext(AccountContext);

  return (
    <PageFrame
      className="loss-page"
      header={
        <header className="loss-header">
          <p className="loss-eyebrow">ROUND OVER</p>
          <h1>YOU LOSE!</h1>
        </header>
      }
      footer={<p>NeverWord © 2026</p>}
    >
      <main>
        <h2>LOSER</h2>
      {state?.reason === 'false-bluff' ? (
        <p>
          {state.winningPlayerName || 'The other player'} submitted {state.word}.
        </p>
      ) : state?.reason === 'admitted-to-bluff' ? (
        <p>{state.losingPlayerName || 'The player'} admitted to bluffing.</p>
      ) : state?.reason === 'failed-bluff-response' ? (
        <p>
          {state.losingPlayerName || 'The player'} loses for failing to provide a word starting with {state.currentLetters}.
        </p>
      ) : state?.losingPlayerName ? (
          <p>{state.losingPlayerName} loses for completing the real word {state.word}.</p>
        ) : state?.losingPlayer ? (
          <p>{getPlayerLabel(state.losingPlayer, accountName)} loses for completing the real word {state.word}.</p>
        ) : (
          <p>You were bluffing or submitted a word that is not a real word.</p>
        )}
        <PlayAgainLink className="loss-button" />
        <Link className="loss-button" to="/">Back to Menu</Link>
      </main>
    </PageFrame>
  );
}
