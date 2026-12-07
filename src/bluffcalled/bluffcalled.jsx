import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AccountContext } from '../shared/accountContext';
import { getPlayerLabel } from '../shared/playerLabel';
import { findShortestValidWordPrefix } from './findShortestValidWordPrefix';
import { getRoomSocket, requestSocketEvent } from '../shared/roomSocket';
import './bluffcalled.css';

export function BluffCalled() {
  const [word, setWord] = useState('');
  const [checkingWord, setCheckingWord] = useState(false);
  const [error, setError] = useState('');
  const { state } = useLocation();
  const navigate = useNavigate();
  const { accountName } = React.useContext(AccountContext);
  const currentLetters = typeof state?.currentLetters === 'string' ? state.currentLetters : '';
  const currentPlayer = state?.currentPlayer;
  const roomCode = state?.roomCode;

  React.useEffect(() => {
    if (!roomCode) {
      return undefined;
    }

    const socket = getRoomSocket();
    function handleGameOver(result) {
      if (result.roomCode !== roomCode) {
        return;
      }

      const losingPlayer = result.players.find((player) => player.id === result.losingPlayerId);
      const winningPlayer = result.players.find((player) => player.id === result.winnerId);
      if (result.reason === 'player-left') {
        window.alert(`${losingPlayer?.name || 'The other player'} left the game.`);
      }
      navigate(result.winnerId === socket.id ? '/winner' : '/loser', {
        state: {
          word: result.word,
          submittedWord: result.submittedWord,
          shortened: result.shortened,
          losingPlayer: losingPlayer?.number,
          losingPlayerName: losingPlayer?.name,
          winningPlayerName: winningPlayer?.name,
          currentLetters: result.currentLetters,
          reason: result.reason,
          roomCode,
        },
      });
    }

    socket.on('game:over', handleGameOver);
    return () => socket.off('game:over', handleGameOver);
  }, [navigate, roomCode]);

  async function submitOnlineResult(hasValidWord, foundWord, submittedWord) {
    const result = await requestSocketEvent('game:bluff-result', {
      roomCode,
      hasValidWord,
      word: foundWord,
      submittedWord,
    });
    if (!result?.success) {
      throw new Error('The game could not submit this bluff response.');
    }
  }

  async function submitWord(event) {
    event.preventDefault();
    const submittedWord = word.trim().toLowerCase();
    if (!submittedWord || checkingWord) {
      return;
    }

    setCheckingWord(true);
    setError('');
    const displayWord = submittedWord.toUpperCase();
    try {
      if (!submittedWord.startsWith(currentLetters.toLowerCase())) {
        if (roomCode) {
          await submitOnlineResult(false, '', displayWord);
          return;
        }
        navigate('/loser', { state: { word: displayWord } });
        return;
      }

      const foundWord = await findShortestValidWordPrefix(submittedWord, currentLetters.length);
      if (!foundWord) {
        if (roomCode) {
          await submitOnlineResult(false, '', displayWord);
          return;
        }
        navigate('/loser', { state: { word: displayWord } });
        return;
      }
      const shortenedWord = foundWord.toUpperCase();
      if (roomCode) {
        await submitOnlineResult(true, shortenedWord, displayWord);
        return;
      }
      navigate('/winner', {
        state: {
          word: shortenedWord,
          submittedWord: displayWord,
          shortened: shortenedWord !== displayWord,
        },
      });
    } catch (requestError) {
      console.error('Unable to verify submitted word:', requestError);
      setError('Could not verify the word right now. Please try again.');
    } finally {
      setCheckingWord(false);
    }
  }

  async function admitBluff(event) {
    if (!roomCode) {
      return;
    }
    event.preventDefault();
    if (checkingWord) {
      return;
    }

    setCheckingWord(true);
    setError('');
    try {
      await submitOnlineResult(false, '', '');
    } catch (requestError) {
      console.error('Unable to admit the bluff:', requestError);
      setError('Unable to submit your response. Please try again.');
    } finally {
      setCheckingWord(false);
    }
  }

  return (
    <div className="bluff-page">
      <header className="bluff-called-header">
        <h1>
          {state?.callerName
            ? `${state.callerName} `
            : currentPlayer
              ? `${getPlayerLabel(currentPlayer, accountName)} `
              : ''}
          CALLED BLUFF
        </h1>
      </header>
      <main>
        <h2>Type a word that starts with {currentLetters} or admit to bluffing.</h2>
        <form className="bluff-word-form" onSubmit={submitWord}>
          <input
            id="word-input"
            type="text"
            placeholder="Enter word"
            value={word}
            onChange={(event) => setWord(event.target.value.replace(/[^a-z]/gi, '').toUpperCase())}
            aria-label="Word to check"
          />
          {error && <p className="word-check-error" role="alert">{error}</p>}
          <button type="submit" disabled={!word.trim() || checkingWord}>
            {checkingWord ? 'Checking word...' : 'Submit Word'}
          </button>
        </form>
        <Link to="/loser" onClick={admitBluff}>ADMIT TO BLUFF</Link>
      </main>
      <footer><p>NeverWord © 2026</p></footer>
    </div>
  );
}
