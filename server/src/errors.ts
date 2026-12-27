/** Errors that are safe to show to the client, with the HTTP status they map to. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, message);
  }
}

/** The request is valid, but not in the current state of the attempt. */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}
