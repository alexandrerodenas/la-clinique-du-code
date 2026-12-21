---
name: security-checkup
description: "The Code Clinic security checkup. Resolves the scope (working tree, path or branch diff), dispatches the Immunologist, read-only, and returns its report: threats an attacker can actually reach, each with an attack path. Use when the user runs /security-checkup or explicitly asks for a Code Clinic security checkup."
argument-hint: "[path… | branch:<name>]"
---

# Security checkup

You coordinate a consultation with the Immunologist. **Nothing is modified
during a security checkup.**

1. **Resolve the scope** from the arguments (what the user typed after the
   command):
   - empty: the work of the current session, else the uncommitted changes, which
     are `git diff HEAD` **plus** the new files it does not show
     (`git ls-files --others --exclude-standard`);
   - `<path>` (one or more): those files, as they are;
   - `branch:<name>`: `git diff <base>...<name>`, with the base from
     `git symbolic-ref --short refs/remotes/origin/HEAD` (else `main`, else
     `master`). If `<name>` is not checked out, tell the Immunologist to read
     files with `git show <name>:<path>`, because the working tree holds other
     code.

   If the scope is empty or the branch is missing, tell the user and stop.
2. **Dispatch the `immunologist` subagent** with your harness's delegation tool
   (`Agent` in Claude Code, where a plugin install prefixes the name with
   `la-clinique-du-code:`; `task` in OpenCode; the agent tool in Copilot).
   Give it the list of files in scope, new files included, the diff command to
   run, what you know of the project, and the language the user writes in. It
   cannot ask the user anything.
3. **Return its report as is.** It is a prescription for the `surgeon`: the user
   approves all `X` findings or a subset by ID.
