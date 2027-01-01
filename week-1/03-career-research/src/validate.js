const MAX_SKILLS = 30;

function checkText(body, field, max, errors) {
  const value = body[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${field} must be a non-empty string`);
  } else if (value.trim().length > max) {
    errors.push(`${field} must be at most ${max} characters`);
  }
}

export function validateCareerRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { errors: ["Request body must be a JSON object"] };
  }

  const errors = [];
  checkText(body, "targetRole", 100, errors);
  checkText(body, "experienceLevel", 50, errors);
  checkText(body, "location", 100, errors);

  const { currentSkills, weeksAvailable } = body;
  if (!Array.isArray(currentSkills)) {
    errors.push("currentSkills must be an array of strings (it can be empty)");
  } else if (currentSkills.length > MAX_SKILLS) {
    errors.push(`currentSkills can have at most ${MAX_SKILLS} entries`);
  } else if (!currentSkills.every((s) => typeof s === "string" && s.trim().length > 0 && s.length <= 50)) {
    errors.push("every entry in currentSkills must be a non-empty string of at most 50 characters");
  }

  // Bonus: optional roadmap length. Defaults to the four weeks the spec asks for.
  if (weeksAvailable !== undefined) {
    if (!Number.isInteger(weeksAvailable) || weeksAvailable < 1 || weeksAvailable > 12) {
      errors.push("weeksAvailable must be an integer between 1 and 12");
    }
  }

  if (errors.length > 0) return { errors };

  return {
    value: {
      targetRole: body.targetRole.trim(),
      currentSkills: [...new Set(currentSkills.map((s) => s.trim()))],
      experienceLevel: body.experienceLevel.trim(),
      location: body.location.trim(),
      weeksAvailable: weeksAvailable ?? 4,
    },
  };
}
