import { randomBytes } from "node:crypto";
import { hash, verify } from "argon2";
import { Op } from "sequelize";
import { Role, Session, User } from "../../config/models/auth.model.js";
import { hashToken } from "../middleware/auth.middleware.js";

export const sessionLifetime = 8 * 60 * 60 * 1000;
// Keep password verification work similar for unknown accounts.
const dummyHash = await hash(randomBytes(32));

const profile = (user: User) => ({
  id: user.id,
  userName: user.userName,
  firstName: user.firstName,
  lastName: user.lastName,
  role: user.role?.name,
});

const withRole = { model: Role, as: "role" };

export async function authenticate(userName: string, password: string) {
  const user = await User.findOne({ where: { userName }, include: withRole });
  const valid = await verify(user?.passwordHash ?? dummyHash, password);
  if (!user?.isActive || !valid) return null;

  const token = randomBytes(32).toString("hex");
  await Session.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } });
  await Session.create({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + sessionLifetime),
  });
  return { token, user: profile(user) };
}

export async function endSession(token: string) {
  await Session.destroy({ where: { tokenHash: hashToken(token) } });
}

export async function findProfile(userId: number) {
  return profile(await User.findByPk(userId, { include: withRole, rejectOnEmpty: true }));
}
