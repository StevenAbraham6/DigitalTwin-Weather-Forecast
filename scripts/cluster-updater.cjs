const fs = require("node:fs");
const path = require("node:path");
const { execFile, fork, spawnSync } = require("node:child_process");
const { promisify } = require("node:util");

const CLUSTER_UPDATER_PROTOCOL = 1;
const exec = promisify(execFile);
const commitPattern = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/;
const idPattern = /^[a-f0-9-]{36}$/;

function updateRoot(projectRoot) {
  return path.join(projectRoot, "pipeline", "admin-data", "software-updates");
}

function readState(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
}

function writeState(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value)}\n`, { mode: 0o600 });
  fs.renameSync(temporary, file);
}

function git(root, ...args) {
  return exec("git", args, {
    cwd: root, timeout: 65_000, maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  }).then(({ stdout }) => stdout.trim());
}

function currentRelease(root) {
  const query = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8", timeout: 3000 }).stdout?.trim();
  const commit = query("rev-parse", "--verify", "HEAD");
  const branch = query("symbolic-ref", "--quiet", "--short", "HEAD");
  const installed = readState(path.join(updateRoot(root), "release.json"));
  return {
    commit: commitPattern.test(commit || "") ? commit : null,
    branch: branch || (installed?.commit === commit ? installed.branch : null),
  };
}

function validateTarget(target) {
  if (!idPattern.test(target?.id || "") || !commitPattern.test(target?.commit || "")
    || typeof target.branch !== "string" || target.branch.length > 255 || /[\x00-\x20\x7f]/.test(target.branch)) {
    throw new Error("Invalid software release.");
  }
}

async function listBranches(root) {
  let output;
  try { output = await git(root, "ls-remote", "--heads", "origin"); }
  catch { throw new Error("Could not read branches from origin. Check Git access on the master."); }
  return Object.fromEntries(output.split("\n").flatMap((line) => {
    const [commit, ref] = line.split("\t");
    return commitPattern.test(commit) && ref?.startsWith("refs/heads/") ? [[ref.slice(11), commit]] : [];
  }));
}

function stagePath(root, target) {
  validateTarget(target);
  return path.join(updateRoot(root), `stage-${target.id}`);
}

async function assertClean(root) {
  if (await git(root, "status", "--porcelain", "--untracked-files=no")) {
    throw new Error("This checkout has local changes. Commit or stash them before retrying.");
  }
}

async function prepareRelease(root, target, installed) {
  validateTarget(target);
  await assertClean(root);
  await git(root, "check-ref-format", `refs/heads/${target.branch}`);
  try { await git(root, "fetch", "--no-tags", "origin", target.commit); }
  catch { throw new Error("Could not fetch the selected commit from origin. Check Git access on this node."); }
  let protocol;
  try { protocol = await git(root, "show", `${target.commit}:scripts/cluster-updater.cjs`); }
  catch { throw new Error("The selected branch does not contain the cluster updater."); }
  if (!protocol.split("\n").includes(`const CLUSTER_UPDATER_PROTOCOL = ${CLUSTER_UPDATER_PROTOCOL};`)) {
    throw new Error("This release needs a different updater. Install its updater manually first.");
  }
  const stage = stagePath(root, target);
  fs.mkdirSync(stage, { recursive: true, mode: 0o700 });
  const dependencies = Boolean(await git(root, "diff", "--name-only", installed.commit, target.commit, "--", "package.json", "package-lock.json"));
  if (dependencies && !fs.existsSync(path.join(stage, "node_modules"))) {
    for (const file of ["package.json", "package-lock.json"]) {
      fs.writeFileSync(path.join(stage, file), await git(root, "show", `${target.commit}:${file}`));
    }
    try {
      await exec(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--omit=dev"], { cwd: stage, timeout: 120_000 });
    } catch {
      fs.rmSync(path.join(stage, "node_modules"), { recursive: true, force: true });
      throw new Error("Could not install the new Node dependencies. Check npm access on this node.");
    }
  }
  writeState(path.join(stage, "prepared.json"), { target, installed, dependencies });
}

async function supervise(root) {
  const directory = updateRoot(root);
  const attemptFile = path.join(directory, "attempt.json");
  const releaseFile = path.join(directory, "release.json");
  const modules = path.join(root, "node_modules");
  let child;
  let deploying = false;
  let stopping = false;

  function stopChild() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
    const processToStop = child;
    return new Promise((resolve) => {
      const timeout = setTimeout(() => processToStop.kill("SIGKILL"), 5000);
      processToStop.once("exit", () => { clearTimeout(timeout); resolve(); });
      processToStop.kill("SIGTERM");
    });
  }

  function startChild(resume) {
    const app = fork(path.join(root, "server", "server.js"), [], {
      cwd: root, stdio: ["inherit", "inherit", "inherit", "ipc"],
      env: { ...process.env, CLUSTER_UPDATER_PROTOCOL: String(CLUSTER_UPDATER_PROTOCOL), CLUSTER_RESUME_PROFILE: resume ? "1" : "0" },
    });
    child = app;
    app.on("message", (message) => {
      if (app !== child || message?.type !== "cluster-deploy" || deploying || stopping) return;
      deploying = true;
      deploy(message.target).catch((error) => console.error(`Updater: ${error.message}`)).finally(() => { deploying = false; });
    });
    app.once("exit", (code, signal) => {
      if (!deploying && !stopping) process.exitCode = code ?? (signal ? 1 : 0);
    });
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("The server did not pass its startup check.")), 20_000);
      const rejectExit = () => { clearTimeout(timeout); reject(new Error("The server stopped before it was ready.")); };
      app.once("exit", rejectExit);
      app.once("error", rejectExit);
      app.on("message", (message) => {
        if (message?.type === "cluster-ready" && (!resume || message.configured)) {
          clearTimeout(timeout);
          app.off("exit", rejectExit);
          app.off("error", rejectExit);
          resolve();
        }
      });
    });
  }

  async function restore(attempt) {
    const stage = stagePath(root, attempt.target);
    const backup = path.join(stage, "previous-node_modules");
    await git(root, "checkout", "--no-overwrite-ignore", "--detach", attempt.previous.commit);
    if (fs.existsSync(backup)) {
      fs.rmSync(modules, { recursive: true, force: true });
      fs.renameSync(backup, modules);
    }
    writeState(releaseFile, attempt.previous);
  }

  async function deploy(target) {
    const stage = stagePath(root, target);
    const prepared = readState(path.join(stage, "prepared.json"));
    const previous = currentRelease(root);
    const attempt = { target, previous, status: "restarting" };
    let stopped = false;
    try {
      if (!prepared || prepared.target.commit !== target.commit || prepared.target.branch !== target.branch
        || previous.commit !== prepared.installed.commit) throw new Error("The prepared release is no longer valid. Retry the update.");
      await assertClean(root);
      writeState(attemptFile, attempt);
      await stopChild();
      stopped = true;
      await git(root, "checkout", "--no-overwrite-ignore", "--detach", target.commit);
      if (prepared.dependencies) {
        if (fs.existsSync(modules)) fs.renameSync(modules, path.join(stage, "previous-node_modules"));
        fs.renameSync(path.join(stage, "node_modules"), modules);
      }
      writeState(releaseFile, { commit: target.commit, branch: target.branch });
      await startChild(true);
      writeState(attemptFile, { ...attempt, status: "applied" });
      fs.rmSync(stage, { recursive: true, force: true });
    } catch (error) {
      const failed = { ...attempt, status: "failed", message: error.message };
      let restored = false;
      if (stopped) {
        await stopChild();
        try { await restore(attempt); restored = true; }
        catch { failed.message += " The previous release could not be restored automatically."; }
      }
      writeState(attemptFile, failed);
      if (restored) {
        fs.rmSync(stage, { recursive: true, force: true });
        await startChild(true);
      } else if (stopped) {
        throw new Error(failed.message);
      }
    }
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, async () => { stopping = true; await stopChild(); process.exit(0); });
  }
  const interrupted = readState(attemptFile);
  if (interrupted?.status === "restarting") {
    await restore(interrupted);
    writeState(attemptFile, { ...interrupted, status: "failed", message: "The previous update was interrupted and restored." });
  }
  try { await startChild(false); }
  catch (error) { await stopChild(); throw error; }
}

if (require.main === module) {
  supervise(path.resolve(process.argv[2])).catch((error) => { console.error(`Updater: ${error.message}`); process.exitCode = 1; });
}

module.exports = { CLUSTER_UPDATER_PROTOCOL, commitPattern, currentRelease, listBranches, prepareRelease, validateTarget, updateRoot, readState, writeState };
