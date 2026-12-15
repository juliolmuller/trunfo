# `.agents/`

Agent-agnostic configuration for this repository. The root [`AGENTS.md`](../AGENTS.md) is the entry point; this folder holds everything it points to.

```text
.agents/
├── rules/    Guidelines, one topic per file. Read on demand from AGENTS.md.
├── skills/   Repeatable procedures in the Agent Skills format (SKILL.md).
├── agents/   Specialized sub-agent definitions, when we need them.
└── gates/    Deterministic checks: scripts that pass or fail.
```

## Why this layout

- `AGENTS.md` is the open format read by most coding agents (Codex, Cursor, GitHub Copilot, OpenCode, Zed, Claude Code and others). Gemini CLI reads `GEMINI.md` by default; to use it here, add `AGENTS.md` to `context.fileName` in your Gemini CLI user settings while keeping the default, for example `["AGENTS.md", "GEMINI.md"]`, so other projects still load their `GEMINI.md`. The repository keeps no tool-specific config for this.
- `.agents/skills/` is the project skills directory that most agents discover on their own, following the [Agent Skills](https://agentskills.io) format.
- Claude Code reads `AGENTS.md` natively since v2.1.277, but only when no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` exists in the working directory or any directory above it. That is why there is no `CLAUDE.md` here. Do not add one: its presence makes Claude Code ignore `AGENTS.md`. If Claude Code doesn't pick up this file:
  - update to v2.1.281 or later, which is needed on Amazon Bedrock, Google Vertex AI and Microsoft Foundry, through LLM gateways and with telemetry disabled;
  - check for a `CLAUDE.local.md` here or a `CLAUDE.md` in a parent folder;
  - check the **Project instructions** setting in `/config`, or set it to read both files. See [Claude Code's AGENTS.md docs](https://code.claude.com/docs/en/memory#agents-md).

## Rules

Plain Markdown, in English, one topic per file. Each rule says what to do and, briefly, why. Rules describe the intended product and conventions, not the current implementation, so they stay valid if the code is rewritten.

## Skills

Each skill is a folder with a `SKILL.md` that has `name` and `description` front matter, following the [Agent Skills specification](https://agentskills.io/specification). There are none yet.

Claude Code reads project skills from `.claude/skills/` only, not from `.agents/skills/`. When the first skill is added, link the two folders (`.claude/skills` → `../.agents/skills`) so every agent sees the same files.

## Agents

Sub-agent definitions (for example, a reviewer that checks a change against the rules). There are none yet. The format is not yet standardized across tools, so write them as plain Markdown with front matter and keep them tool-neutral.

## Gates

Scripts that any person, agent or CI job can run, and that exit with a non-zero code on failure. A rule that must always hold belongs here, because agents and people may skip prose. See [workflow](./rules/workflow.md#quality-gates).
