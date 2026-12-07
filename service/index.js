const path = require('node:path');
const { createServer } = require('node:http');
const { randomInt } = require('node:crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { Server } = require('socket.io');
const {
  addUser,
  addLeaderboardScore,
  connectToDatabase,
  getLeaderboardEntries,
  getUserByEmail,
  getUserByToken,
  removeUserToken,
  setUserToken,
} = require('./database');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);
const rooms = new Map();
const games = new Map();
const roomCodeCharacters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode() {
  let roomCode;
  do {
    roomCode = Array.from({ length: 4 }, () =>
      roomCodeCharacters[randomInt(roomCodeCharacters.length)],
    ).join('');
  } while (rooms.has(roomCode));
  return roomCode;
}

function getGameState(roomCode, game) {
  return {
    roomCode,
    players: game.players,
    currentPlayerId: game.currentPlayerId,
    letters: game.letters,
    lastPlayerId: game.lastPlayerId,
    bluffPending: Boolean(game.bluffPending),
    bluffCallerId: game.bluffPending?.callerId || null,
    bluffResponderId: game.bluffPending?.responderId || null,
  };
}

function notifyPlayerLeft(roomCode, game, socketId) {
  if (game.finished) {
    return;
  }
  const leavingPlayer = game.players.find((player) => player.id === socketId);
  const winner = game.players.find((player) => player.id !== socketId);
  if (!leavingPlayer || !winner) {
    return;
  }

  game.finished = true;
  io.to(winner.id).emit('game:over', {
    roomCode,
    word: '',
    losingPlayerId: leavingPlayer.id,
    winnerId: winner.id,
    players: game.players,
    currentLetters: game.letters,
    reason: 'player-left',
  });
}

io.on('connection', (socket) => {
  socket.on('room:create', (identity, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = generateRoomCode();
    const hostName = typeof identity?.name === 'string' ? identity.name.trim() : '';
    rooms.set(roomCode, {
      hostSocketId: socket.id,
      hostName,
      hostIsGuest: identity?.isGuest === true || !hostName,
    });
    socket.join(roomCode);
    acknowledge({ success: true, roomCode });
  });

  socket.on('room:join', (identity, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof identity?.code === 'string' ? identity.code.trim().toUpperCase() : '';
    const room = rooms.get(roomCode);
    if (!room) {
      acknowledge({ success: false });
      return;
    }

    const joiningName = typeof identity?.name === 'string' ? identity.name.trim() : '';
    const joiningIsGuest = identity?.isGuest === true || !joiningName;
    const hostNumber = !room.hostIsGuest && joiningIsGuest ? 2 : 1;
    const joiningNumber = hostNumber === 1 ? 2 : 1;
    const players = [
      {
        id: room.hostSocketId,
        name: room.hostIsGuest ? `Player ${hostNumber}` : room.hostName,
        number: hostNumber,
      },
      {
        id: socket.id,
        name: joiningIsGuest ? `Player ${joiningNumber}` : joiningName,
        number: joiningNumber,
      },
    ];
    const game = {
      players,
      starterId: room.hostSocketId,
      currentPlayerId: room.hostSocketId,
      letters: '',
      lastPlayerId: null,
      finished: false,
      bluffPending: null,
    };
    games.set(roomCode, game);
    socket.join(roomCode);
    rooms.delete(roomCode);
    const gameState = getGameState(roomCode, game);
    io.to(room.hostSocketId).emit('room:player-joined', gameState);
    acknowledge({ success: true, gameState });
  });

  socket.on('game:letter', (move, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof move?.roomCode === 'string' ? move.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isPlayer = game?.players.some((player) => player.id === socket.id);
    if (!game || !isPlayer || game.finished || game.bluffPending || game.currentPlayerId !== socket.id) {
      acknowledge({ success: false });
      return;
    }
    if (typeof move.letter !== 'string' || !/^[A-Z]$/.test(move.letter)) {
      acknowledge({ success: false });
      return;
    }

    game.letters += move.letter;
    game.lastPlayerId = socket.id;
    game.currentPlayerId = game.players.find((player) => player.id !== socket.id).id;
    io.to(roomCode).emit('game:state', getGameState(roomCode, game));
    acknowledge({ success: true });
  });

  socket.on('game:finish', (result, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof result?.roomCode === 'string' ? result.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isPlayer = game?.players.some((player) => player.id === socket.id);
    const word = typeof result?.word === 'string' ? result.word.toUpperCase() : '';
    if (
      !game
      || !isPlayer
      || game.finished
      || game.bluffPending
      || game.currentPlayerId !== socket.id
      || !/^[A-Z]{4,}$/.test(word)
      || word.length !== game.letters.length + 1
      || !word.startsWith(game.letters)
    ) {
      acknowledge({ success: false });
      return;
    }

    game.finished = true;
    const winner = game.players.find((player) => player.id !== socket.id);
    io.to(roomCode).emit('game:over', {
      roomCode,
      word,
      losingPlayerId: socket.id,
      winnerId: winner.id,
      players: game.players,
      reason: 'spelled-word',
    });
    acknowledge({ success: true });
  });

  socket.on('game:bluff', (request, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof request?.roomCode === 'string' ? request.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isPlayer = game?.players.some((player) => player.id === socket.id);
    if (
      !game
      || !isPlayer
      || game.finished
      || game.bluffPending
      || game.currentPlayerId !== socket.id
      || game.letters.length < 2
    ) {
      acknowledge({ success: false });
      return;
    }

    const responder = game.players.find((player) => player.id !== socket.id);
    game.bluffPending = { callerId: socket.id, responderId: responder.id };
    const gameState = getGameState(roomCode, game);
    io.to(roomCode).emit('game:state', gameState);
    io.to(responder.id).emit('game:bluff-called', {
      roomCode,
      currentLetters: game.letters,
      currentPlayer: game.players.find((player) => player.id === socket.id).number,
      callerName: game.players.find((player) => player.id === socket.id).name,
    });
    acknowledge({ success: true });
  });

  socket.on('game:bluff-result', (result, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof result?.roomCode === 'string' ? result.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isResponder = game?.bluffPending?.responderId === socket.id;
    const hasValidWord = result?.hasValidWord === true;
    const word = typeof result?.word === 'string' ? result.word.toUpperCase() : '';
    const submittedWord = typeof result?.submittedWord === 'string'
      ? result.submittedWord.toUpperCase()
      : '';
    if (!game || game.finished || !isResponder) {
      acknowledge({ success: false });
      return;
    }
    if (
      hasValidWord
      && (
        !/^[A-Z]+$/.test(word)
        || !/^[A-Z]+$/.test(submittedWord)
        || !word.startsWith(game.letters)
        || !submittedWord.startsWith(game.letters)
        || !submittedWord.startsWith(word)
      )
    ) {
      acknowledge({ success: false });
      return;
    }

    const callerId = game.bluffPending.callerId;
    const loserId = hasValidWord ? callerId : socket.id;
    const winner = game.players.find((player) => player.id !== loserId);
    game.finished = true;
    io.to(roomCode).emit('game:over', {
      roomCode,
      word: hasValidWord ? word : '',
      submittedWord,
      shortened: hasValidWord && word !== submittedWord,
      losingPlayerId: loserId,
      winnerId: winner.id,
      players: game.players,
      currentLetters: game.letters,
      reason: hasValidWord
        ? 'false-bluff'
        : submittedWord
          ? 'failed-bluff-response'
          : 'admitted-to-bluff',
    });
    acknowledge({ success: true });
  });

  socket.on('game:rematch', (request, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof request?.roomCode === 'string' ? request.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isPlayer = game?.players.some((player) => player.id === socket.id);
    if (!game || !isPlayer || !game.finished) {
      acknowledge({ success: false });
      return;
    }

    game.finished = false;
    game.bluffPending = null;
    game.currentPlayerId = game.starterId;
    game.letters = '';
    game.lastPlayerId = null;
    const gameState = getGameState(roomCode, game);
    io.to(roomCode).emit('game:rematch', { roomCode, gameState });
    acknowledge({ success: true, gameState });
  });

  socket.on('game:leave', (request, acknowledge) => {
    const roomCode = typeof request?.roomCode === 'string' ? request.roomCode.trim().toUpperCase() : '';
    const game = games.get(roomCode);
    const isPlayer = game?.players.some((player) => player.id === socket.id);
    if (!game || !isPlayer || game.finished) {
      if (typeof acknowledge === 'function') {
        acknowledge({ success: false });
      }
      return;
    }

    notifyPlayerLeft(roomCode, game, socket.id);
    games.delete(roomCode);
    if (typeof acknowledge === 'function') {
      acknowledge({ success: true });
    }
  });

  socket.on('room:close', (code) => {
    const roomCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const room = rooms.get(roomCode);
    if (room?.hostSocketId === socket.id) {
      rooms.delete(roomCode);
      socket.leave(roomCode);
    }
  });

  socket.on('disconnect', () => {
    for (const [roomCode, room] of rooms) {
      if (room.hostSocketId === socket.id) {
        rooms.delete(roomCode);
      }
    }
    for (const [roomCode, game] of games) {
      if (game.players.some((player) => player.id === socket.id)) {
        notifyPlayerLeft(roomCode, game, socket.id);
        games.delete(roomCode);
      }
    }
  });
});

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

async function createUser(email, password) {
  const passwordHash = await bcrypt.hash(password, 10);
  return { email, password: passwordHash };
}

function setAuthCookie(res, token) {
  res.cookie('token', token, {
    path: '/',
    secure: true,
    httpOnly: true,
    sameSite: 'strict',
  });
}

function clearAuthCookie(res) {
  res.clearCookie('token', { path: '/' });
}

app.post('/api/auth', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email || typeof password !== 'string' || !password) {
    res.status(400).send({ msg: 'Email and password are required' });
    return;
  }

  if (await getUserByEmail(email)) {
    res.status(409).send({ msg: 'Existing user' });
    return;
  }

  const user = await createUser(email, password);
  const token = uuidv4();
  try {
    await addUser({ ...user, token });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).send({ msg: 'Existing user' });
      return;
    }
    throw error;
  }

  setAuthCookie(res, token);
  res.send({ email: user.email });
});

app.put('/api/auth', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email || typeof password !== 'string' || !password) {
    res.status(400).send({ msg: 'Email and password are required' });
    return;
  }

  const user = await getUserByEmail(email);
  if (user && (await bcrypt.compare(password, user.password))) {
    const token = uuidv4();
    await setUserToken(user.email, token);
    setAuthCookie(res, token);
    res.send({ email: user.email });
  } else {
    res.status(401).send({ msg: 'Unauthorized' });
  }
});

app.delete('/api/auth', async (req, res) => {
  await removeUserToken(req.cookies.token);
  clearAuthCookie(res);
  res.send({});
});

app.get('/api/user/me', async (req, res) => {
  const user = await getUserByToken(req.cookies.token);
  if (user) {
    res.send({ email: user.email });
  } else {
    res.status(401).send({ msg: 'Unauthorized' });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  const entries = await getLeaderboardEntries();
  res.json({ entries: entries.map(formatLeaderboardScore), latestScore: null });
});

app.post('/api/leaderboard', async (req, res) => {
  const user = await getUserByToken(req.cookies.token);
  if (!user) {
    res.status(401).json({ msg: 'Unauthorized' });
    return;
  }

  const { word } = req.body || {};
  if (typeof word !== 'string' || word.length === 0) {
    res.status(400).json({ msg: 'A word is required' });
    return;
  }

  const score = {
    username: user.email,
    word,
    length: word.length,
  };
  const result = await addLeaderboardScore(score);
  const entries = await getLeaderboardEntries();
  res.status(201).json({
    entries: entries.map(formatLeaderboardScore),
    latestScore: formatLeaderboardScore(result.score),
  });
});

function formatLeaderboardScore(score) {
  return {
    username: score.username,
    word: score.word,
    length: score.length,
    date: score.createdAt instanceof Date ? score.createdAt.toISOString() : null,
  };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', (req, res) => {
  res.status(404).json({ msg: 'Not found' });
});

app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
    return;
  }
  next();
});

app.use((error, req, res, next) => {
  console.error('Request failed:', error);
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(500).json({ msg: 'Internal server error' });
});

const port = process.env.PORT || (process.argv.length > 2 ? process.argv[2] : 4000);
async function start() {
  await connectToDatabase();
  httpServer.listen(port, function () {
    console.log(`Listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error(`Unable to start service: ${error.message}`);
  process.exitCode = 1;
});
