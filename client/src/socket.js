import { io } from "socket.io-client";
import { API } from "./config";

export const socket = io(API, {
  autoConnect: false,
});


export function connectSocket(token) {
  socket.auth = { token };
  socket.connect();
}