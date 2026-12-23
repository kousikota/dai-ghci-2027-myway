// Cross-platform helper for backend tasks, so the same npm scripts work on Windows, macOS and
// Linux. Usage: node scripts/backend.mjs <setup|dev|lint|format|test>
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backend = join(dirname(fileURLToPath(import.meta.url)), "..", "backend");
const isWindows = process.platform === "win32";
const venvPython = join(backend, ".venv", isWindows ? "Scripts/python.exe" : "bin/python");

function run(command, args) {
  const result = spawnSync(command, args, { cwd: backend, stdio: "inherit" });
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function python(...args) {
  if (!existsSync(venvPython)) {
    console.error("backend/.venv is missing. Run `npm run setup` first.");
    process.exit(1);
  }
  run(venvPython, args);
}

const tasks = {
  setup() {
    // Python 3.12 is required (the Windows launcher is `py`; elsewhere `python3.12`).
    if (isWindows) run("py", ["-3.12", "-m", "venv", ".venv"]);
    else run("python3.12", ["-m", "venv", ".venv"]);
    python("-m", "pip", "install", "--upgrade", "pip");
    python("-m", "pip", "install", "-r", "requirements.lock");
    python("-m", "pip", "install", "--no-deps", "-e", ".");
  },
  dev() {
    // Watch only the app code: watching .venv makes a package install restart the server.
    python(
      "-m", "uvicorn", "--factory", "app.main:create_app",
      "--reload", "--reload-dir", "app", "--port", "8000",
    );
  },
  seed() {
    python("-m", "app.seed", ...process.argv.slice(3));
  },
  textbooks() {
    // One-time download of the NCERT chapters into backend/data/textbooks (not committed).
    python("-u", "-m", "app.library.ncert", ...process.argv.slice(3));
  },
  lint() {
    python("-m", "ruff", "check", ".");
    python("-m", "ruff", "format", "--check", ".");
    python("-m", "mypy");
  },
  format() {
    python("-m", "ruff", "check", "--fix", ".");
    python("-m", "ruff", "format", ".");
  },
  test() {
    python("-m", "pytest");
  },
};

const task = tasks[process.argv[2]];
if (!task) {
  console.error(`Usage: node scripts/backend.mjs <${Object.keys(tasks).join("|")}>`);
  process.exit(1);
}
task();
