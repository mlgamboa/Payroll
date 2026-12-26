import { z } from "zod";
import { validate } from "./validate.middleware.js";

export const loginBody = z.object({
  userName: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(1024),
});

export const validateLogin = validate({ body: loginBody });
