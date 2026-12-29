// CHANGE: nayi file — WebSocket (Socket.IO): city room mein turant message
const jwt = require('jsonwebtoken');
const User = require('../models/User');
let io = null;

function attach(server) {
  const { Server } = require('socket.io');
  io = new Server(server, { cors: { origin: '*' } });
  io.use(async (socket, next) => {
    try {
      const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      const user = await User.findById(id);
      if (!user || user.isActive === false || !(user.role === 'admin' || user.verifyStatus === 'approved')) return next(new Error('not allowed'));
      socket.userId = String(user._id);
      socket.room = user.role === 'admin' ? socket.handshake.auth.room : user.cityRoom;
      next();
    } catch { next(new Error('not allowed')); }
  });
  io.on('connection', (socket) => { if (socket.room) socket.join(socket.room); });
}
const emit = (room, event, data) => io && io.to(room).emit(event, data);
// member hataya ya disable kiya to turant room se bahar
const kick = (userId) => io && io.sockets.sockets.forEach(s => s.userId === String(userId) && s.disconnect(true));
module.exports = { attach, emit, kick };
