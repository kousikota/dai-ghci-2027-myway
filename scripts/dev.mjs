// Starts the backend (port 8000) and the frontend (port 5173) together, with labelled output.
// Ctrl+C, or either one stopping, stops both. Usage: npm run dev
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const vite = join(root, "frontend", "node_modules", "vite", "bin", "vite.js");

if (!existsSync(vite)) {
  console.error("Frontend packages are missing. Run `npm run setup` first.");
  process.exit(1);
}

const processes = [
  { name: "api", command: [join(root, "scripts", "backend.mjs"), "dev"], cwd: root },
  { name: "web", command: [vite], cwd: join(root, "frontend") },
];

const children = processes.map(({ name, command, cwd }) => {
  const child = spawn(process.execPath, command, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    // Each server gets its own process group, so the whole tree (uvicorn's reloader too) can be
    // stopped. On Windows this also means its own (hidden) console: uvicorn's reloader sends
    // Ctrl+C to every process on its console when it restarts, which would stop this script too.
    detached: true,
    windowsHide: true,
  });
  const label = `[${name}] `;
  for (const stream of [child.stdout, child.stderr]) {
    let partial = "";
    stream.on("data", (chunk) => {
      const lines = (partial + chunk.toString()).split(/\r?\n/);
      partial = lines.pop() ?? "";
      for (const line of lines) process.stdout.write(label + line + "\n");
    });
  }
  child.on("exit", (code) => {
    process.stdout.write(`${label}stopped${code ? ` (exit code ${code})` : ""}\n`);
    stopAll(code ?? 0);
  });
  return child;
});

// Stop a child and everything it started (the backend runs Python under Node).
function stopTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill();
    }
  }
}

let stopping = false;
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  children.forEach(stopTree);
  setTimeout(() => process.exit(code), 1000);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

console.log("Starting MyWay: open http://localhost:5173 once both are ready. Ctrl+C stops both.");
