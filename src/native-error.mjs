export class NativeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
