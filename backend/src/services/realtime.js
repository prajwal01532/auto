// Holds the Socket.IO server so controllers can emit without circular imports.
let io = null;
export const setIO = (server) => { io = server; };
export const emitTo = (room, event, payload) => io?.to(room).emit(event, payload);
export const rooms = {
  user: (id) => `user:${id}`,
  garage: (id) => `garage:${id}`,
  request: (id) => `request:${id}`,
  admin: 'admin',
};
