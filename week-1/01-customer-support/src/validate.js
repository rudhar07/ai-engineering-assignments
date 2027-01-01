import { ALLOWED_TONES } from "./policies.js";

const MAX_NAME_LENGTH = 100;
const MAX_COMPLAINT_LENGTH = 2000;

function isNonBlankString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// Returns { errors } when the body is invalid, otherwise { value } with trimmed fields.
export function validateSupportRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const { customerName, complaint, tone } = body;
  const errors = [];

  if (!isNonBlankString(customerName)) {
    errors.push("customerName must be a non-empty string");
  } else if (customerName.trim().length > MAX_NAME_LENGTH) {
    errors.push(`customerName must be at most ${MAX_NAME_LENGTH} characters`);
  }

  if (!isNonBlankString(complaint)) {
    errors.push("complaint must be a non-empty string");
  } else if (complaint.trim().length > MAX_COMPLAINT_LENGTH) {
    errors.push(`complaint must be at most ${MAX_COMPLAINT_LENGTH} characters`);
  }

  if (!isNonBlankString(tone)) {
    errors.push(`tone must be one of: ${ALLOWED_TONES.join(", ")}`);
  } else if (!ALLOWED_TONES.includes(tone.trim().toLowerCase())) {
    errors.push(`tone must be one of: ${ALLOWED_TONES.join(", ")}`);
  }

  if (errors.length > 0) return { errors };

  return {
    value: {
      customerName: customerName.trim(),
      complaint: complaint.trim(),
      tone: tone.trim().toLowerCase(),
    },
  };
}
