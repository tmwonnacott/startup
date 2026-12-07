import { io } from 'socket.io-client';

let roomSocket;

export function getRoomSocket() {
  if (!roomSocket) {
    roomSocket = io({ autoConnect: false });
  }
  if (!roomSocket.connected) {
    roomSocket.connect();
  }
  return roomSocket;
}

export function requestSocketEvent(eventName, payload) {
  const socket = getRoomSocket();
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(eventName, payload, (error, result) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(result);
    });
  });
}
