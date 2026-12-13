import { connectDB } from "@/lib/db";
import { User, type UserDoc } from "@/models";
import { hashPassword, verifyPassword, type SessionUser } from "@/lib/auth";
import { badRequest, conflict, unauthorized } from "@/lib/errors";
import type { UserDTO } from "./types";
import { publish } from "@/lib/events";

export function toUserDTO(u: UserDoc): UserDTO {
  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    role: u.role as "traveler" | "partner",
    homeCity: u.homeCity ?? "",
    bio: u.bio ?? "",
    createdAt: u.createdAt.toISOString(),
  };
}

function toSession(u: UserDoc): SessionUser {
  return { id: String(u._id), email: u.email, name: u.name, role: u.role as "traveler" | "partner" };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: "traveler" | "partner";
}): Promise<{ user: UserDTO; session: SessionUser }> {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw conflict("An account with this email already exists");
  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role,
  });
  publish({ type: "user.registered", entity: "user", entityId: String(user._id), version: 1 });
  return { user: toUserDTO(user), session: toSession(user) };
}

export async function loginUser(input: { email: string; password: string }): Promise<{ user: UserDTO; session: SessionUser }> {
  await connectDB();
  const user = (await User.findOne({ email: input.email }).select("+passwordHash").lean()) as UserDoc | null;
  if (!user) throw unauthorized("Invalid email or password");
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw unauthorized("Invalid email or password");
  return { user: toUserDTO(user), session: toSession(user) };
}

export async function getUserById(id: string): Promise<UserDTO | null> {
  await connectDB();
  const user = (await User.findById(id).lean()) as UserDoc | null;
  return user ? toUserDTO(user) : null;
}

export async function updateProfile(
  userId: string,
  patch: { name?: string; homeCity?: string; bio?: string },
): Promise<UserDTO> {
  await connectDB();
  const user = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true }).lean();
  if (!user) throw badRequest("User not found");
  publish({ type: "user.updated", entity: "user", entityId: userId, version: 1 });
  return toUserDTO(user as UserDoc);
}
