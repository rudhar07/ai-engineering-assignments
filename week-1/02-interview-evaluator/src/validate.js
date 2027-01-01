const LIMITS = {
  topic: 100,
  difficulty: 50,
  question: 1000,
  candidateAnswer: 4000,
  referenceAnswer: 4000,
};

const REQUIRED = ["topic", "difficulty", "question", "candidateAnswer"];

function checkString(body, field, errors) {
  const value = body[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${field} must be a non-empty string`);
  } else if (value.trim().length > LIMITS[field]) {
    errors.push(`${field} must be at most ${LIMITS[field]} characters`);
  }
}

// Whitespace-only answers are treated as empty. referenceAnswer is optional (bonus).
export function validateEvaluationRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  for (const field of REQUIRED) checkString(body, field, errors);
  if (body.referenceAnswer !== undefined) checkString(body, "referenceAnswer", errors);

  if (errors.length > 0) return { errors };

  const value = {};
  for (const field of REQUIRED) value[field] = body[field].trim();
  if (body.referenceAnswer !== undefined) value.referenceAnswer = body.referenceAnswer.trim();
  return { value };
}
