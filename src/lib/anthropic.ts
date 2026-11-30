import Anthropic from "@anthropic-ai/sdk";

// Single shared Anthropic client + model default. Centralized so a client-config
// or model change happens in exactly one place — both API routes (analyze, parse)
// import from here instead of each constructing their own client and re-reading
// the env var. The model decision is documented in CLAUDE.md (Sonnet 5.5 is a
// closed decision; latency is output-bound, so don't swap it as a perf fix).
export const anthropic = new Anthropic();
export const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

// How much the model thinks before answering. The routes send no thinking
// setting (those differ per model: between_tools exists only on Sonnet 5.5,
// disabled is a 400 there and on Opus 5.5), so CLAUDE_MODEL can name any
// current model. Effort is the one control they all accept; low keeps thinking
// to a minimum. An unknown value falls back to low.
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
export const EFFORT = EFFORTS.includes(process.env.CLAUDE_EFFORT ?? "") ? process.env.CLAUDE_EFFORT : "low";

// SDK 0.39 predates output_config and does not type it: the routes spread this
// into their request params so it goes to the API as-is.
export const EFFORT_PARAM = { output_config: { effort: EFFORT } } as object;
