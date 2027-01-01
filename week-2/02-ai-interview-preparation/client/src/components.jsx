import React from "react";

export function ProfileSelect({ profiles, value, onChange, disabled }) {
  return (
    <label>
      Profile
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="">Select a profile</option>
        {profiles.map((p) => (
          <option key={p._id} value={p._id}>
            {p.role} · {p.experienceLevel} · {p.topics.join(", ")}
          </option>
        ))}
      </select>
    </label>
  );
}
