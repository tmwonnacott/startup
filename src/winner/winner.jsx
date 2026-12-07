import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageFrame } from '../shared/pageFrame';
import { saveLeaderboardScore } from '../leaderboard/leaderboardStorage';
import { AccountContext } from '../shared/accountContext';
import { PlayAgainLink } from '../shared/playAgainLink';
import './winner.css';

export function Winner() {
  const { state } = useLocation();
  const word = state?.word;
  const navigate = useNavigate();
  const { accountName, accountLoading } = React.useContext(AccountContext);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const hasWord = typeof word === 'string' && word.length > 0;
  const winReasonMessage = state?.reason === 'player-left'
    ? `${state.losingPlayerName || 'The other player'} left the game.`
    : state?.reason === 'admitted-to-bluff'
    ? `${state.losingPlayerName || 'The player'} admitted to bluffing.`
    : state?.reason === 'failed-bluff-response'
      ? `${state.losingPlayerName || 'The player'} couldn't think of a real word that started with ${state.currentLetters}.`
      : '';
  const isLoggedIn = !accountLoading
    && accountName !== 'Guest'
    && accountName !== 'Account unavailable';

  async function submitScore(event) {
    event.preventDefault();
    if (!isLoggedIn || !hasWord || submitting) {
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      const data = await saveLeaderboardScore({
        username: accountName,
        word: typeof word === 'string' ? word : '',
        length: typeof word === 'string' ? word.length : 0,
      });
      navigate('/leaderboard', {
        state: { showLatestScore: true, latestScore: data.latestScore },
      });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save your score.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame
      className="winner-page"
      header={
        <header className="win-header">
          <p className="win-eyebrow">ROUND OVER</p>
          <h1>YOU WIN!</h1>
        </header>
      }
      footer={<p>NeverWord © 2026</p>}
    >
      <main>
        <h2>Well played!</h2>
        <nav className="win-actions" aria-label="Game options">
          {state?.reason !== 'player-left' && <PlayAgainLink className="win-button" />}
          <Link className="win-button win-button--secondary" to="/">Main Menu</Link>
        </nav>
        <br></br>
        {state?.shortened && state?.submittedWord && word && (
          <p>
            Shortened {state.submittedWord} to the first letters that contain a word: {word}
          </p>
        )}
        {word && <h2>Your Word: {word}</h2>}
        {winReasonMessage ? (
          <p role="status">{winReasonMessage}</p>
        ) : (
          <form className="win-leaderboard" aria-labelledby="leaderboard-title" onSubmit={submitScore}>
            <div className="win-leaderboard-heading">
              <h3 id="leaderboard-title">
                {isLoggedIn ? '' : 'Login to Submit to Leaderboard'}
              </h3>
              {!accountLoading && !isLoggedIn && (
                <Link
                  className="win-button"
                  to="/login"
                  state={{ returnTo: '/winner', returnState: state }}
                >
                  Login/Register
                </Link>
              )}
            </div>
            {accountLoading && <h3 id = 'leaderboard-title'>Checking account...</h3>}
            {isLoggedIn && <h3>Submitting as {accountName}</h3>}
            {isLoggedIn && !hasWord && <p>No valid word is available to submit.</p>}
            {submitError && <p role="alert">{submitError}</p>}
            <button
              className="win-button win-button--secondary"
              type="submit"
              disabled={accountLoading || !isLoggedIn || !hasWord || submitting}
            >
              {submitting ? 'Submitting...' : 'Submit to Leaderboard'}
            </button>
          </form>
        )}
      </main>
    </PageFrame>
  );
}
