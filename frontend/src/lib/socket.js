import { io } from 'socket.io-client';
import { API_URL, TOKEN_KEY } from './api';

let socket = null;

export function getSocket() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  if (socket && socket.auth?.token === token) return socket;
  socket?.disconnect();
  socket = io(new URL(API_URL).origin, { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
