// Prints what the model receives at each memory stage, using a fake model
// and synthetic prompts. No API key or network needed.
//   npm run trace
import request from "supertest";
import { createApp } from "../src/app.js";
import { createStatelessMemory } from "../src/memory/statelessMemory.js";
import { arrayMemory, resetArrayMemory } from "../src/memory/arrayMemory.js";
import { createMapMemory } from "../src/memory/mapMemory.js";

function createPrintingModel() {
  let n = 0;
  return {
    async invoke(messages) {
      n += 1;
      console.log(`  model call ${n}:`);
      for (const m of messages) {
        const text = m.role === "system" ? "<tutor system prompt>" : m.content;
        console.log(`    ${m.role.padEnd(9)} ${text}`);
      }
      return { text: `(fake reply ${n})` };
    },
  };
}

const script = [
  ["chat-a", "My preferred language is JavaScript."],
  ["chat-b", "My preferred language is Python."],
  ["chat-a", "Which language do I prefer?"],
];

async function runStage(title, memory) {
  console.log(`\n=== ${title} ===`);
  const app = createApp({ model: createPrintingModel(), memory });
  for (const [conversationId, prompt] of script) {
    console.log(`> POST /api/tutor/chat ${conversationId}: "${prompt}"`);
    await request(app).post("/api/tutor/chat").send({ conversationId, prompt });
  }
}

resetArrayMemory();
await runStage("Stage 1: stateless", createStatelessMemory());
await runStage("Stage 2: one shared array (unsafe)", arrayMemory);
await runStage("Stage 3: Map keyed by conversationId", createMapMemory());
