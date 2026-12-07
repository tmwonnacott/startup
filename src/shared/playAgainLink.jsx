import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getRoomSocket, requestSocketEvent } from './roomSocket';

export function PlayAgainLink({ className }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const roomCode = state?.roomCode;
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!roomCode) {
      return undefined;
    }

    const socket = getRoomSocket();
    function handleRematch(result) {
      if (result.roomCode === roomCode) {
        navigate('/start', { state: { roomCode, gameState: result.gameState } });
      }
    }

    socket.on('game:rematch', handleRematch);
    return () => socket.off('game:rematch', handleRematch);
  }, [navigate, roomCode]);

  async function handleClick(event) {
    if (!roomCode) {
      return;
    }
    event.preventDefault();
    if (starting) {
      return;
    }

    setStarting(true);
    setError('');
    try {
      const result = await requestSocketEvent('game:rematch', { roomCode });
      if (!result?.success) {
        throw new Error('The game could not be restarted.');
      }
    } catch (requestError) {
      console.error('Unable to start a rematch:', requestError);
      setError('Unable to start a new game. Please try again.');
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <Link className={className} to="/start" onClick={handleClick}>
        {starting ? 'Starting new game...' : 'Play Again With Same Players'}
      </Link>
      {error && <p className="rematch-error" role="alert">{error}</p>}
    </>
  );
}
