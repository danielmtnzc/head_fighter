/** Error de la API con su estado HTTP y un código para el juego. */
export class Fail extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
