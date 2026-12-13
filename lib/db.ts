import mongoose from "mongoose";
import { env } from "./env";

declare global {
  var __tnMongoose: { conn: Promise<typeof mongoose> | null };
}

const cache = (globalThis.__tnMongoose ??= { conn: null });

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  const uri = env().MONGODB_URI;
  cache.conn = mongoose.connect(uri, {
    maxPoolSize: 20,
    bufferCommands: false,
  });
  try {
    return await cache.conn;
  } catch (err) {
    cache.conn = null;
    throw err;
  }
}

export function dbName(): string {
  return mongoose.connection.name;
}
