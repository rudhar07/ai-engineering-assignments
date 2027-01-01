import { tool } from "langchain";
import * as z from "zod";
import { getUniversityInformation, listTopics } from "./lookup.js";

export const universityInfoTool = tool(
  async ({ topic }) => {
    const result = getUniversityInformation(topic);
    console.log(
      `[tool] get_university_information topic="${topic}" -> ${result.found ? `found "${result.topic}"` : "not found"}`
    );
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description: `Look up official university policy or dates for ONE topic. Known topics: ${listTopics().join(
      ", "
    )}. Call it once per topic; for a question about several topics call it several times.`,
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(50)
        .describe("A single topic name such as 'attendance', 'fees' or 'library'"),
    }),
  }
);
