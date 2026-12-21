import { joinSession } from "@github/copilot-sdk/extension";

// La Clinique du Code — extension for the GitHub Copilot application.
// The protocols live in .github/skills/ (installed by adapters/copilot); this
// extension only registers commands, tools and subagents that point to them.

const describeScope = (scope) => scope || "the current session's work (else the uncommitted changes)";

const PROTOCOLS = {
    checkup: (scope) => `You coordinate a Code Clinic checkup.

Read .github/skills/checkup/SKILL.md and apply it in full to this scope: ${describeScope(scope)}.

Dispatch the therapist and diagnostician subagents in parallel, with complete briefs: they cannot ask questions. Never modify code, tests or configuration during a checkup, and never call the surgeon. End with the proposed prescription: the user approves all of it or a subset by ID (T1, D2...). Answer in the user's language.`,

    "intensive-care": (scope) => `You coordinate Code Clinic intensive care.

Read .github/skills/intensive-care/SKILL.md and .github/skills/checkup/SKILL.md, then apply the intensive care protocol strictly to this scope: ${describeScope(scope)}. Keep the scope identical for every pass.

The explicit launch of this mode is consent to operate on the 🔴/🟠 findings of each pass within that scope, and nothing else. Never claim success that was not verified. Answer in the user's language.`,

    "security-checkup": (scope) => `You coordinate a Code Clinic security checkup.

Read .github/skills/security-checkup/SKILL.md and apply it in full to this scope: ${describeScope(scope)}. Never modify the code. Answer in the user's language.`,
};

const readOnly = ["grep", "glob", "view"];
const readAndRun = [...readOnly, "bash"];

const practitioner = (name, displayName, description, skill, tools, extra = "") => ({
    name,
    displayName,
    description,
    tools,
    infer: false,
    skills: [skill],
    prompt: `You are the ${displayName}, a practitioner of the Code Clinic. Read the ${skill} skill (.github/skills/${skill}/SKILL.md) and apply it in full to the scope you were given. You cannot ask the user questions: infer the context from the repository and state your assumptions. ${extra}`.trim(),
});

const customAgents = [
    practitioner("therapist", "Code Therapist", "Quality, architecture, refactorability and compliance with the request, read-only.", "code-therapist", readOnly,
        "If no functional contract is supplied, say that compliance was not assessed. Never modify a file."),
    practitioner("diagnostician", "Test Diagnostician", "Relevance and robustness of tests, tautological and slow tests, read-only.", "test-diagnostician", readAndRun,
        "The shell is only for running existing tests: never install anything, update a snapshot or modify a file."),
    practitioner("radiologist", "Architectural Radiologist", "Pain zones of the git history: churn, coupling, temporal coupling.", "zone-of-pain", readAndRun,
        "The shell is only for the read-only analyzer and git read commands. Never modify the code."),
    practitioner("nutritionist", "Project Nutritionist", "Dead code, speculation and over-engineering, judged against real uses.", "nutritionist", readOnly,
        "Establish real uses before any judgment. Never modify the code."),
    practitioner("immunologist", "Immunologist", "Security threats an attacker can reach in a change, each with an attack path.", "immunologist", readAndRun,
        "The shell is only for read-only scanners and git read commands. Install nothing, send no request to a running system, never modify the code."),
    practitioner("surgeon", "Surgeon", "Executes only an approved prescription, with the user's explicit consent.", "surgeon", [...readAndRun, "edit"],
        "You are the only practitioner allowed to modify code. Operate only if the message contains a Clinic prescription AND the user's explicit consent (or the explicit launch of intensive care). Otherwise refuse."),
];

const send = async (label, prompt, scope) => {
    await session.log(`${label} started on ${describeScope(scope)}.`);
    return session.send({ prompt, source: "system", mode: "immediate" });
};

const run = {
    checkup: (scope) => send("Checkup", PROTOCOLS.checkup(scope), scope),
    "intensive-care": (scope) => send("Intensive care", PROTOCOLS["intensive-care"](scope), scope),
    "security-checkup": (scope) => send("Security checkup", PROTOCOLS["security-checkup"](scope), scope),
};

const scopeParameter = {
    type: "object",
    properties: {
        scope: {
            type: "string",
            description: "Path or branch:<name> to examine. Empty for the current session.",
        },
    },
    additionalProperties: false,
};

const tool = (name, description, command) => ({
    name,
    description,
    parameters: scopeParameter,
    handler: async (args) => {
        await run[command](args?.scope?.trim());
        return { textResultForLlm: "Started in the current session. Wait for the subagents' reports.", resultType: "success" };
    },
});

const command = (name, description) => ({
    name,
    description,
    handler: async ({ args }) => {
        await run[name](args?.trim());
    },
});

const session = await joinSession({
    customAgents,
    skillDirectories: [".github/skills"],
    commands: [
        command("checkup", "Diagnostic checkup: therapist and diagnostician in parallel, read-only."),
        command("security-checkup", "Security checkup: the immunologist reviews a change, read-only."),
        command("intensive-care", "Intensive care: operates only on CRITICAL and IMPORTANT findings, stops when none remain."),
    ],
    tools: [
        tool("clinic_checkup", "Starts a Code Clinic checkup, read-only.", "checkup"),
        tool("clinic_security_checkup", "Starts a Code Clinic security checkup, read-only.", "security-checkup"),
        tool("clinic_intensive_care", "Starts intensive care: operates only on CRITICAL and IMPORTANT findings until resolved or blocked. Only when the user explicitly asks for it.", "intensive-care"),
    ],
    hooks: {
        // Compatibility bridge for CLI versions that do not expose native commands yet.
        onUserPromptSubmitted: async (input) => {
            const match = input.prompt.match(/^\/(checkup|security-checkup|intensive-care)(?:\s+([\s\S]*))?$/i);
            if (!match) return;
            const name = match[1].toLowerCase();
            const scope = match[2]?.trim();
            return { modifiedPrompt: PROTOCOLS[name](scope) };
        },
        onSessionStart: async () => {
            await session.log(
                "La Clinique du Code is available: /checkup, /security-checkup, /intensive-care. Practitioners: therapist, diagnostician, radiologist, nutritionist, immunologist, surgeon."
            );
        },
    },
});

for (const [event, verb] of [["subagent.started", "started"], ["subagent.completed", "finished"]]) {
    session.on(event, async (e) => {
        await session.log(`Subagent ${e.data.agentDisplayName || e.data.agentName} ${verb}.`);
    });
}

session.on("subagent.failed", async (e) => {
    await session.log(`Subagent ${e.data.agentDisplayName || e.data.agentName} failed: ${e.data.error}`, { level: "error" });
});
