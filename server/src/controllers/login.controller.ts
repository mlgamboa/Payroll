import { readSessionToken, sessionCookie } from "../middleware/auth.middleware.js";
import { HttpError } from "../middleware/error.middleware.js";
import type { ApiEvent } from "../middleware/handle.middleware.js";
import { authenticate, endSession, findProfile, sessionLifetime } from "../services/login.service.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
});

export async function login({ body, response }: ApiEvent) {
  const session = await authenticate(body.userName, body.password);
  if (!session) throw new HttpError(401, "Invalid username or password");
  response.cookie(sessionCookie, session.token, { ...cookieOptions(), maxAge: sessionLifetime });
  return { user: session.user };
}

export async function logout({ request, response }: ApiEvent) {
  const token = readSessionToken(request);
  if (token) await endSession(token);
  response.clearCookie(sessionCookie, cookieOptions());
}

export async function currentUser({ userId }: ApiEvent) {
  return { user: await findProfile(userId!) };
}
