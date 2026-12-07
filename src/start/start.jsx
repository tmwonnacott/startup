import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageFrame } from '../shared/pageFrame';
import { AccountContext } from '../shared/accountContext';
import { getPlayerLabel } from '../shared/playerLabel';
import { getRoomSocket, requestSocketEvent } from '../shared/roomSocket';
import './start.css';

export function StartGame() {
  const { state } = useLocation();
  if (state?.roomCode && state?.gameState) {
    return <OnlineStartGame roomCode={state.roomCode} initialGameState={state.gameState} />;
  }
  return <LocalStartGame />;
}

function LocalStartGame() {
  const [letter, setLetter] = useState('');
  const [currentLetters, setCurrentLetters] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState(1);
  const [checkingWord, setCheckingWord] = useState(false);
  const [error, setError] = useState('');
  const { accountName } = React.useContext(AccountContext);
  const navigate = useNavigate();

  async function submitLetter() {
    if (!/^[A-Z]$/.test(letter) || checkingWord) {
      return;
    }

    const submittedLetter = letter;
    const nextLetters = [...currentLetters, submittedLetter];
    setLetter('');
    setError('');

    if (nextLetters.length >= 4) {
      setCheckingWord(true);
      try {
        const submittedWord = nextLetters.join('');
        const response = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(submittedWord.toLowerCase())}`,
        );
        if (response.status === 404) {
          setCurrentLetters(nextLetters);
          setCurrentPlayer((player) => (player === 1 ? 2 : 1));
          return;
        }
        if (!response.ok) {
          throw new Error(`Dictionary lookup failed with status ${response.status}`);
        }

        const entries = await response.json();
        if (Array.isArray(entries) && entries.length > 0) {
          navigate('/loser', {
            state: {
              losingPlayer: currentPlayer,
              word: submittedWord,
              reason: 'submitted a real word',
            },
          });
          return;
        }

        setCurrentLetters(nextLetters);
        setCurrentPlayer((player) => (player === 1 ? 2 : 1));
      } catch (requestError) {
        console.error('Unable to verify submitted word:', requestError);
        setError('The dictionary service is unavailable. Your letter was not submitted; please try again.');
        setLetter(submittedLetter);
      } finally {
        setCheckingWord(false);
      }
    } else {
      setCurrentLetters(nextLetters);
      setCurrentPlayer((player) => (player === 1 ? 2 : 1));
    }

  }

  return (
    <PageFrame
      className="game-page"
      footerClassName="game-footer"
      footer={
        <>
          <Link to="/" className="btn btn-primary">Home</Link>
          <p>NeverWord © 2026</p>
        </>
      }
    >
      <main className="container text-center game-screen">
        <p className="current-player-turn">
          {checkingWord
            ? 'Checking word...'
            : currentPlayer === 1
              ? `Submit a letter ${getPlayerLabel(1, accountName)}`
              : 'Waiting for Player 2 to Submit a Letter'}
        </p>
        <br></br>
        <h2>Current Letters</h2>
        <p className="current-letters">{currentLetters.join('') || '_'}</p>
        {currentLetters.length > 0 && (
          <h3>
            {getPlayerLabel(currentPlayer === 1 ? 2 : 1, accountName)} Chose the Letter:{' '}
            {currentLetters[currentLetters.length - 1]}
          </h3>
        )}
        <form
          className="letter-form"
          onSubmit={(event) => {
            event.preventDefault();
            submitLetter();
          }}
        >
          <input
            type="text"
            className="form-control letter-input"
            maxLength="1"
            aria-label="Choose a letter"
            value={letter}
            onChange={(event) => setLetter(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1))}
            disabled={checkingWord}
          />
          <button
            type="submit"
            className="btn btn-primary submit-letter"
            disabled={!/^[A-Z]$/.test(letter) || checkingWord}
          >
            {checkingWord ? 'Checking...' : 'Submit Letter'}
          </button>
        </form>
        {error && <p className="word-check-error" role="alert">{error}</p>}
        <p className="call-bluff">CALL BLUFF!</p>
        {currentLetters.length >= 2 ? (
          <Link
            to="/bluff-called"
            state={{ currentLetters: currentLetters.join(''), currentPlayer }}
            aria-label="Call bluff"
          >
            <img src="/BigRedButton.png" width="100" alt="Call bluff" />
          </Link>
        ) : (
          <span className="bluff-button-disabled" aria-label="Call bluff is available after two letters">
            <img src="/BigRedButton.png" width="100" alt="" />
          </span>
        )}
      </main>
    </PageFrame>
  );
}

function OnlineStartGame({ roomCode, initialGameState }) {
  const [gameState, setGameState] = useState(initialGameState);
  const [socketId, setSocketId] = useState('');
  const [letter, setLetter] = useState('');
  const [checkingWord, setCheckingWord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  React.useEffect(() => {
    const socket = getRoomSocket();
    setSocketId(socket.id || '');

    function handleGameState(nextState) {
      if (nextState.roomCode === roomCode) {
        setGameState(nextState);
      }
    }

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

    function handleBluffCalled(result) {
      if (result.roomCode === roomCode) {
        navigate('/bluff-called', {
          state: {
            roomCode,
            currentLetters: result.currentLetters,
            currentPlayer: result.currentPlayer,
            callerName: result.callerName,
          },
        });
      }
    }

    function handleConnect() {
      setSocketId(socket.id);
    }

    socket.on('game:state', handleGameState);
    socket.on('game:over', handleGameOver);
    socket.on('game:bluff-called', handleBluffCalled);
    socket.on('connect', handleConnect);
    return () => {
      socket.off('game:state', handleGameState);
      socket.off('game:over', handleGameOver);
      socket.off('game:bluff-called', handleBluffCalled);
      socket.off('connect', handleConnect);
    };
  }, [navigate, roomCode]);

  const currentPlayer = gameState?.players.find(
    (player) => player.id === gameState.currentPlayerId,
  );
  const myPlayer = gameState?.players.find((player) => player.id === socketId);
  const previousPlayer = gameState?.players.find(
    (player) => player.id === gameState.lastPlayerId,
  );
  const bluffResponder = gameState?.players.find(
    (player) => player.id === gameState.bluffResponderId,
  );
  const isMyTurn = Boolean(currentPlayer && currentPlayer.id === socketId);
  const isBusy = checkingWord || submitting;

  async function submitLetter() {
    if (!/^[A-Z]$/.test(letter) || !isMyTurn || gameState.bluffPending || isBusy) {
      return;
    }

    const submittedLetter = letter;
    const nextWord = `${gameState.letters}${submittedLetter}`;
    setLetter('');
    setError('');
    setSubmitting(true);

    try {
      if (nextWord.length >= 4) {
        setCheckingWord(true);
        let entries;
        try {
          const response = await fetch(
            `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(nextWord.toLowerCase())}`,
          );
          if (response.status === 404) {
            entries = [];
          } else if (!response.ok) {
            throw new Error(`Dictionary lookup failed with status ${response.status}`);
          } else {
            entries = await response.json();
          }
        } catch (requestError) {
          console.error('Unable to verify submitted word:', requestError);
          setError('The dictionary service is unavailable. Your letter was not submitted; please try again.');
          setLetter(submittedLetter);
          return;
        }

        if (Array.isArray(entries) && entries.length > 0) {
          const result = await requestSocketEvent('game:finish', { roomCode, word: nextWord });
          if (!result?.success) {
            throw new Error('The game could not finish this word.');
          }
          return;
        }
      }

      const result = await requestSocketEvent('game:letter', {
        roomCode,
        letter: submittedLetter,
      });
      if (!result?.success) {
        throw new Error('The game rejected this letter.');
      }
    } catch (requestError) {
      console.error('Unable to submit game move:', requestError);
      setError('Unable to submit your letter. Please try again.');
      setLetter(submittedLetter);
    } finally {
      setCheckingWord(false);
      setSubmitting(false);
    }
  }

  async function callBluff(event) {
    event.preventDefault();
    if (!isMyTurn || gameState.bluffPending || submitting) {
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const result = await requestSocketEvent('game:bluff', { roomCode });
      if (!result?.success) {
        throw new Error('The game could not start a bluff challenge.');
      }
    } catch (requestError) {
      console.error('Unable to call bluff:', requestError);
      setError('Unable to call bluff. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame
      className="game-page"
      footerClassName="game-footer"
      footer={
        <>
          <Link to="/" className="btn btn-primary">Home</Link>
          <p>NeverWord © 2026</p>
        </>
      }
    >
      <main className="container text-center game-screen">
        <p className="current-player-turn">
          {checkingWord
            ? 'Checking word...'
            : gameState.bluffPending
              ? `Waiting for ${bluffResponder?.name || 'the other player'} to submit a word`
            : isMyTurn
              ? `Your turn, ${myPlayer?.name || 'Player'}`
              : currentPlayer
                ? `Waiting for ${currentPlayer.name}`
                : 'Connecting to game...'}
        </p>
        <br />
        <h2>Current Letters</h2>
        <p className="current-letters">{gameState.letters || '_'}</p>
        {gameState.bluffPending ? (
          <h3>Bluff Called</h3>
        ) : gameState.letters.length > 0 && (
          <h3>
            {previousPlayer?.name || 'A player'} chose the letter:{' '}
            {gameState.letters[gameState.letters.length - 1]}
          </h3>
        )}
        <form
          className="letter-form"
          onSubmit={(event) => {
            event.preventDefault();
            submitLetter();
          }}
        >
          <input
            type="text"
            className="form-control letter-input"
            maxLength="1"
            aria-label="Choose a letter"
            value={letter}
            onChange={(event) => setLetter(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1))}
            disabled={!isMyTurn || gameState.bluffPending || isBusy}
          />
          <button
            type="submit"
            className="btn btn-primary submit-letter"
            disabled={!/^[A-Z]$/.test(letter) || !isMyTurn || gameState.bluffPending || isBusy}
          >
            {checkingWord ? 'Checking...' : 'Submit Letter'}
          </button>
        </form>
        {error && <p className="word-check-error" role="alert">{error}</p>}
        <p className="call-bluff">CALL BLUFF!</p>
        {gameState.letters.length >= 2 && isMyTurn && !gameState.bluffPending ? (
          <Link
            to="#"
            onClick={callBluff}
            aria-label="Call bluff"
          >
            <img src="/BigRedButton.png" width="100" alt="Call bluff" />
          </Link>
        ) : (
          <span className="bluff-button-disabled" aria-label="Call bluff is available on your turn after two letters">
            <img src="/BigRedButton.png" width="100" alt="" />
          </span>
        )}
      </main>
    </PageFrame>
  );
}
