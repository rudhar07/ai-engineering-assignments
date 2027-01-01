import mongoose from "mongoose";

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error("Set MONGODB_URI in .env");
  await mongoose.connect(uri);
  console.log("MongoDB connected:", mongoose.connection.name);
}
