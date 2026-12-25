import type { ErrorRequestHandler } from "express";
import { ForeignKeyConstraintError, UniqueConstraintError } from "sequelize";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const handleError: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
  } else if (error instanceof UniqueConstraintError) {
    response.status(409).json({ error: "A record with the same value already exists" });
  } else if (error instanceof ForeignKeyConstraintError) {
    response.status(409).json({ error: "A referenced record does not exist or is in use" });
  } else if (error.status >= 400 && error.status < 500) {
    response.status(error.status).json({ error: "Invalid request body" });
  } else {
    console.error("API request failed", error);
    response.status(500).json({ error: "Internal server error" });
  }
};
