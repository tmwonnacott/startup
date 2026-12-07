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

io.on('connection', (socket) => {
  socket.on('room:create', (_payload, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = generateRoomCode();
    rooms.set(roomCode, { hostSocketId: socket.id });
    socket.join(roomCode);
    acknowledge({ success: true, roomCode });
  });

  socket.on('room:join', (code, acknowledge) => {
    if (typeof acknowledge !== 'function') {
      return;
    }
    const roomCode = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const room = rooms.get(roomCode);
    if (!room) {
      acknowledge({ success: false });
      return;
    }
    socket.join(roomCode);
    io.to(room.hostSocketId).emit('room:player-joined');
    acknowledge({ success: true });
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
