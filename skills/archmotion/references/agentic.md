# Profile: Agentic / multi-agent

How an orchestrator plans, delegates to sub-agents, calls tools and MCP servers, uses memory, and asks a human when it matters.

Start from the bundled example: `node scripts/archmotion.mjs init agentic spec.json` (also in the repo as examples/agentic.json).

## Suggested lanes (top to bottom)

- Interface (tone: blue)
- Orchestration (tone: purple)
- Sub-agents (tone: purple)
- Tools and context (tone: teal)
- Models (tone: orange)

## Node kinds that fit

user, chat, orchestrator, agent, llm, tool, mcp, memory, guardrail, human, db, external

## Patterns that make a good diagram of this kind

- One scene per question: "plan and delegate", "tool call with approval", "failure and retry".
- Show fan-out with a step that lists several edges at once, then fan-in as separate reply steps (back: true).
- Put every LLM call on a visible edge (agent to llm) with a data chip such as "prompt 2.1k tok".
- Show the human-in-the-loop and the guardrail as nodes, not as footnotes.
- Keep sub-agents in one lane so the delegation reads left to right.

The linter checks the structural rules of this profile and prints advice as warnings.
