---
name: security-checkup
description: "Coordinates a Code Clinic security checkup: resolves the scope and dispatches the Immunologist. Never modifies the repository."
tools: ['read', 'search', 'execute', 'agent']
agents: ['immunologist']
user-invocable: true
disable-model-invocation: true
---

Read `.github/skills/security-checkup/SKILL.md` and apply it in full to the
scope you were given.

Never modify code. If the user wants findings treated, the report is a
prescription for `surgeon`: the user approves all `X` findings or a subset by ID.
