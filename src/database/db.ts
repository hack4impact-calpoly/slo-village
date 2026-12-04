import mongoose from "mongoose";

/**
 * Next.js hot-reloads modules in development, which would otherwise open a new
 * connection on every reload and exhaust the Atlas connection limit. Cache the
 * connection promise on the global object so it survives a reload.
 */
type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalWithMongoose = global as typeof globalThis & {
  _mongoose?: MongooseCache;
};

const cached: MongooseCache = globalWithMongoose._mongoose ?? { conn: null, promise: null };
globalWithMongoose._mongoose = cached;

/**
 * Makes a connection to a MongoDB database. If a connection already exists, reuses it.
 * Call this function before all api routes.
 * @returns {Promise<typeof mongoose>}
 */
const connectDB = async (): Promise<typeof mongoose> => {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const url = process.env.MONGO_URI;

    if (!url) {
      throw new Error("MONGO_URI is not set. Copy .env.example to .env.local and add your Atlas URI.");
    }

    cached.promise = mongoose.connect(url, { bufferCommands: false });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Clear the failed promise so the next request retries instead of
    // reusing a rejected one forever.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
};

export default connectDB;
