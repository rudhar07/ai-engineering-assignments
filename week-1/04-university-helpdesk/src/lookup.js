import { universityInformation } from "./data.js";

// Common ways the model (or a student) may name a topic. Only maps words to existing topics,
// it never adds new information.
const ALIASES = {
  attendance: ["attendance requirement", "minimum attendance"],
  examination: ["exam", "exams", "examinations", "end-term exams", "end term exams", "exam schedule", "exam dates"],
  fees: ["fee", "fee payment", "semester fee", "semester fees", "fee deadline"],
  library: ["library hours", "library timings", "library timing"],
  assignments: ["assignment", "late submission", "late submissions", "assignment submission"],
  scholarship: ["scholarships", "merit scholarship"],
};

export function normaliseTopic(topic) {
  return String(topic ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function listTopics(data = universityInformation) {
  return data.map((entry) => entry.topic);
}

export function getUniversityInformation(topic, data = universityInformation) {
  const wanted = normaliseTopic(topic);

  const entry = data.find((e) => e.topic === wanted || (ALIASES[e.topic] ?? []).includes(wanted));

  if (!entry) {
    return {
      found: false,
      topic: wanted,
      message: "No information for this topic exists in the university records.",
      availableTopics: listTopics(data),
    };
  }
  return { found: true, topic: entry.topic, information: entry.information };
}
