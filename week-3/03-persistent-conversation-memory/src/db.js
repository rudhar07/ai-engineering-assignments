import mongoose from "mongoose";

export async function connectDB(uri, options = {}) {
  if (!uri) throw new Error("Set MONGO_URI in .env");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
