// Stops user text from closing our delimiter tags early.
export function fence(text) {
  return String(text).replace(/<\/?(profile|question|candidate_answer)>/gi, "[tag removed]");
}

export function profileBlock(profile) {
  return `<profile>
Role: ${fence(profile.role)}
Experience level: ${profile.experienceLevel}
Topics: ${profile.topics.map(fence).join(", ")}
</profile>`;
}
