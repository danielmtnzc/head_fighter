// Lo que comparten las salas (index.js) y la cola (cola.js).

export const PROTO = 1; // igual que en src/net/config.js

export const send = (ws, msg) => {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* conexión ya cerrada */
  }
};

export const close = (ws) => {
  try {
    ws.close(1000);
  } catch {
    /* ya cerrada */
  }
};
