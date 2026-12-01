const from = "BabboNatale";
const fs = require("fs");
const path = require("path");
const { drawAssignments, buildMessage } = require("./assign");

// Minimal .env loader. Looked up next to this script, not in the current directory.
// Real environment variables win over the file.
try {
    const envFile = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
    for (const line of envFile.split(/\r?\n/)) {
        const match = line.match(
            /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/
        );
        if (!match || process.env[match[1]]) continue;

        let value = match[2];
        let quoted;
        if ((quoted = value.match(/^"(?:[^"\\]|\\.)*"/))) {
            try {
                value = JSON.parse(quoted[0]);
            } catch (_) {
                value = quoted[0].slice(1, -1);
            }
        } else if ((quoted = value.match(/^'[^']*'/))) {
            value = quoted[0].slice(1, -1);
        } else {
            // unquoted: drop an inline "# comment"
            value = value.replace(/\s+#.*$/, "");
        }
        process.env[match[1]] = value;
    }
} catch (_) {
    // A .env file is optional when values are provided in the shell.
}

const USN = process.env.SMS_NAME;
const PWD = process.env.SMS_PASSWORD;
const API_URL = "https://http-api.d7networks.com/send";
// Assignments are appended here on real runs. Keep it out of git (see .gitignore).
const OUT_FILE = "./out.txt";

const TEST_PREFIX = "QUESTO E' UN TEST";

const USAGE = `Usage: node draw.js <budget> ['<json>'] [--dry-run] [--test]
  budget   positive whole number of euros
  json     array of {"name", "number"} listed in adjacent couples:
           [A, A's partner, B, B's partner, ...]
           (defaults to the SS_RECIPIENTS variable)
  --dry-run  print the assignments instead of sending the SMS
  --test     send the SMS for real, each prefixed with "${TEST_PREFIX}"`;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const testMode = args.includes("--test");
const [budgetArg, participantsArg] = args.filter(
    (arg) => arg !== "--dry-run" && arg !== "--test"
);

if (!/^\d+$/.test(budgetArg || "") || parseInt(budgetArg, 10) <= 0) {
    console.error(USAGE);
    process.exit(1);
}
const amount = parseInt(budgetArg, 10);

const participants = participantsArg || process.env.SS_RECIPIENTS;
if (!participants) {
    console.error(USAGE);
    process.exit(1);
}

let arr;
try {
    arr = JSON.parse(participants);
} catch (e) {
    // Don't echo the parser's message: it can quote part of the input (phone numbers).
    console.error("The participants must be a valid JSON array.");
    process.exit(1);
}

if (!Array.isArray(arr)) {
    console.error("The participants must be a JSON array.");
    process.exit(1);
}

// Throws if the list is invalid (odd count, fewer than 3 couples, missing fields).
const assignments = drawAssignments(arr);

if (!dryRun && (!USN || !PWD)) {
    console.error("SMS_NAME and SMS_PASSWORD must be set in the environment or .env file.");
    process.exit(1);
}

const recipients = assignments.map(({ giver, receiver }) => ({
    message:
        (testMode ? `${TEST_PREFIX} - ` : "") +
        buildMessage(giver, receiver, amount),
    number: String(giver.number),
}));

const describe = (element) => `to ${element.number}: ${element.message}`;

if (dryRun) {
    recipients.forEach((element) => console.log(describe(element)));
} else {
    // Record every assignment before sending anything: if the file can't be
    // written, the script throws here and no SMS goes out.
    const record = (text) =>
        fs.appendFileSync(OUT_FILE, text, { mode: 0o600 });
    record(
        `# ${new Date().toISOString()}${testMode ? " (TEST)" : ""}\n` +
            recipients.map((element) => `${describe(element)}\n`).join("")
    );

    const promises = recipients.map((element) => {
        const params = new URLSearchParams({
            username: USN,
            password: PWD,
            from,
            content: element.message,
            to: element.number,
        });

        return fetch(`${API_URL}?${params}`, { method: "POST" })
            .then(async (res) => {
                const body = await res.text();
                record(`  -> ${element.number} HTTP ${res.status}: ${body}\n`);
                if (!res.ok) {
                    console.error(
                        `WARNING: HTTP ${res.status} sending to ${element.number}`
                    );
                    process.exitCode = 1;
                }
            })
            .catch((e) => {
                record(`  -> ${element.number} FAILED: ${e.message}\n`);
                console.error(
                    `ERROR: sending to ${element.number} failed: ${e.message}`
                );
                process.exitCode = 1;
            });
    });

    Promise.all(promises).catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
}
