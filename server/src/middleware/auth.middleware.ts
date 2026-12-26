import { createHash } from "node:crypto";
import type { Request } from "express";
import { Op } from "sequelize";
import { Role, Session, User } from "../../config/models/auth.model.js";
import { HttpError } from "./error.middleware.js";
import type { ApiMiddleware } from "./handle.middleware.js";

export const sessionCookie = "payroll_session";

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function readSessionToken(request: Request) {
  return new RegExp(`(?:^|;\\s*)${sessionCookie}=([a-f0-9]{64})(?:;|$)`).exec(request.headers.cookie ?? "")?.[1];
}

export const requireAdmin: ApiMiddleware = {
  async before(request) {
    const token = readSessionToken(request.event.request);
    const session = token
      ? await Session.findOne({
          where: { tokenHash: hashToken(token), expiresAt: { [Op.gt]: new Date() } },
          include: { model: User, as: "user", include: [{ model: Role, as: "role" }] },
        })
      : null;
    if (!session?.user?.isActive) throw new HttpError(401, "Please sign in");
    if (session.user.role?.name !== "admin") throw new HttpError(403, "Administrator access required");
    request.event.userId = session.userId;
  },
};
