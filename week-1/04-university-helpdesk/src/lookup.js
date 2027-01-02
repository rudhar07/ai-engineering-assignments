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

// Lower-case, turn punctuation (e.g. "end-term", "fees?") into spaces and collapse whitespace.
export function normaliseTopic(topic) {
  return String(topic ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
}

// True when every word of `part` appears, in order and as whole words, inside `whole`.
function containsWords(whole, part) {
  return part.length > 0 && ` ${whole} `.includes(` ${part} `);
}

// The model often paraphrases a topic ("attendance policy", "fee payment deadline").
// Match when the input contains a topic name or alias as whole words, or (for inputs of
// 4+ letters) when the input is itself part of an alias. The longest matching term wins.
function findEntry(wanted, data) {
  if (!wanted) return undefined;
  let best;
  for (const entry of data) {
    const terms = [entry.topic, ...(ALIASES[entry.topic] ?? [])].map(normaliseTopic);
    for (const term of terms) {
      const matches =
        term === wanted || containsWords(wanted, term) || (wanted.length >= 4 && containsWords(term, wanted));
      if (matches && (!best || term.length > best.length)) best = { entry, length: term.length };
    }
  }
  return best?.entry;
}

export function listTopics(data = universityInformation) {
  return data.map((entry) => entry.topic);
}

export function getUniversityInformation(topic, data = universityInformation) {
  const wanted = normaliseTopic(topic);

  const entry = findEntry(wanted, data);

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
