import type { ZodType } from "zod";
import { HttpError } from "./error.middleware.js";
import type { ApiMiddleware } from "./handle.middleware.js";

export function validate(schemas: { body?: ZodType; params?: ZodType; query?: ZodType }): ApiMiddleware {
  return {
    before(request) {
      for (const part of ["params", "query", "body"] as const) {
        const result = schemas[part]?.safeParse(request.event[part]);
        if (!result) continue;
        if (!result.success) {
          const [issue] = result.error.issues;
          throw new HttpError(400, `${issue.path.join(".") || part}: ${issue.message}`);
        }
        request.event[part] = result.data;
      }
    },
  };
}
