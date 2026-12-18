import { useEffect, useRef } from 'react';
import { getSocket } from '../lib/socket';

/** Subscribes to a socket event for the component's lifetime. */
export function useSocketEvent(event, handler) {
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const fn = (payload) => ref.current(payload);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [event]);
}

/** Joins a request room so live location/chat/updates arrive. */
export function useRequestRoom(requestId) {
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !requestId) return undefined;
    const join = () => socket.emit('request:join', requestId);
    join();
    socket.on('connect', join);
    return () => { socket.off('connect', join); socket.emit('request:leave', requestId); };
  }, [requestId]);
}
