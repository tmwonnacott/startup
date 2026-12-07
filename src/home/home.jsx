import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageFrame } from '../shared/pageFrame';
import { AccountContext } from '../shared/accountContext';
import { requestSocketEvent } from '../shared/roomSocket';

export function Home() {
  const [gameCode, setGameCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createError, setCreateError] = useState('');
  const { accountName, accountLoading } = React.useContext(AccountContext);
  const navigate = useNavigate();

  async function handleStartGame() {
    if (accountLoading) {
      return;
    }
    setCreatingRoom(true);
    setCreateError('');
    try {
      const isGuest = accountName === 'Guest' || accountName === 'Account unavailable';
      const result = await requestSocketEvent('room:create', {
        name: isGuest ? '' : accountName,
        isGuest,
      });
      if (!result?.success || typeof result.roomCode !== 'string') {
        throw new Error('The server did not create a room.');
      }
      navigate('/waitingroom', { state: { roomCode: result.roomCode } });
    } catch (error) {
      console.error('Unable to create a game room:', error);
      setCreateError('Unable to create a room. Please try again.');
    } finally {
      setCreatingRoom(false);
    }
  }

  async function handleJoinGame(event) {
    event.preventDefault();
    if (accountLoading) {
      return;
    }
    setJoinError('');
    try {
      const isGuest = accountName === 'Guest' || accountName === 'Account unavailable';
      const result = await requestSocketEvent('room:join', {
        code: gameCode,
        name: isGuest ? '' : accountName,
        isGuest,
      });
      if (!result?.success) {
        setJoinError('room does not exist');
        return;
      }
      navigate('/start', {
        state: { roomCode: gameCode, gameState: result.gameState },
      });
    } catch (error) {
      console.error('Unable to join a game room:', error);
      setJoinError('Unable to connect. Please try again.');
    }
  }

  return (
    <PageFrame
      className="home-page"
      footer={
        <>
          <nav aria-label="Main navigation">
            <Link to="/leaderboard" className="btn btn-primary">Leaderboard</Link>
            <Link to="/rules" className="btn btn-primary">Rules</Link>
            {!accountLoading && (accountName === 'Guest' || accountName === 'Account unavailable') && (
              <Link to="/login" className="btn btn-primary">Login/Register</Link>
            )}
          </nav>
          <p>Thomas Wonnacott</p>
          <a id="Github" href="https://github.com/tmwonnacott/startup">GitHub Repo</a>
          <p>NeverWord © 2026</p>
        </>
      }
    >
      <main className="container text-center home-main">
        <div className="join-game-action">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStartGame}
            disabled={creatingRoom || accountLoading}
          >
            {accountLoading ? 'Loading Account...' : creatingRoom ? 'Creating Room...' : 'Start Game'}
          </button>
          {createError && <p className="room-error" role="alert">{createError}</p>}
        </div>
        <form className="join-game" onSubmit={handleJoinGame}>
          <div className="join-game-action">
            <button type="submit" className="btn btn-primary" disabled={accountLoading}>
              Join Game
            </button>
            {joinError && <p className="room-error" role="alert">{joinError}</p>}
          </div>
          <input
            type="text"
            id="game-code"
            className="form-control"
            maxLength="4"
            placeholder="CODE"
            value={gameCode}
            onChange={(event) => {
              setGameCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
              setJoinError('');
            }}
            aria-label="Game code"
            autoComplete="off"
          />
        </form>
      </main>
    </PageFrame>
  );
}
