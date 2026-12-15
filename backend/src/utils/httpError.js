// An error that carries an HTTP status code, so the error handler can answer correctly.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = HttpError;
