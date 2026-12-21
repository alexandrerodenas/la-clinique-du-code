---
description: "Code Clinic security checkup: the Immunologist reviews a change for threats an attacker can actually reach, each finding with an attack path. Read-only."
agent: build
---

# 🦠 Code Clinic security checkup

Load the `security-checkup` skill with the skill tool and apply it in full.

**Scope requested:** `$ARGUMENTS` (empty: the current session's work, else the uncommitted changes).

Never modify code during a security checkup, even though this command runs
under the build agent.
