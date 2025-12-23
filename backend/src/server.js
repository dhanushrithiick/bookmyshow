const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

// expose io globally
app.set('io', io);

io.on('connection', socket => {
  console.log('🟢 Client connected:', socket.id);

  socket.on('JOIN_SHOW', showId => {
    socket.join(`show:${showId}`);
    console.log(`🎭 Joined show room: ${showId}`);
  });

  socket.on('LEAVE_SHOW', showId => {
    socket.leave(`show:${showId}`);
    console.log(`🚪 Left show room: ${showId}`);
  });

  socket.on('disconnect', () => {
    console.log('🔴 Client disconnected:', socket.id);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
