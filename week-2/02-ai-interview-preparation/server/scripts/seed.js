// Seeds three synthetic profiles so question difficulty can be compared across levels.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import InterviewProfile from "../models/InterviewProfile.js";

await connectDB();
const profiles = await InterviewProfile.insertMany([
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Beginner", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: ["JavaScript", "React", "browser APIs"] },
]);
console.log("Seeded", profiles.map((p) => `${p.experienceLevel}: ${p.id}`).join(", "));
await mongoose.disconnect();
