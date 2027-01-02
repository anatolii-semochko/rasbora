#!/usr/bin/env node
// Does Rasbora start by its own instructions? The commands are taken from the documentation and typed on an empty
// computer, then a browser does the guide's steps up to the card on the Dashboard. README.md beside tells the rest.
//
//   node scripts/install-test/run.mjs <scenario> [--ref <git ref>] [--aquarium <path>] [--published] [--keep] [--out <folder>]
//
// Scenarios: first-start, upgrade, aquarium, new-project. Runs the project's real container names: on a computer that has
// Rasbora running use local.sh (a container with a Docker of its own).
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allBlocks, blocksUnder } from "./guide.mjs";
import { openBrowser } from "./browser.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const scenario = argv[0];
const REF = option("--ref") ?? "HEAD";
const AQUARIUM = path.resolve(option("--aquarium") ?? path.join(REPO, "../rasbora-aquarium"));
const AQUARIUM_REF = option("--aquarium-ref") ?? "HEAD";
const PUBLISHED = argv.includes("--published"); // clone from GitHub, as a visitor does - not this checkout
const KEEP = argv.includes("--keep");
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "rasbora-install-"));
const OUT = path.resolve(option("--out") ?? path.join(WORK, "out"));
fs.mkdirSync(OUT, { recursive: true });
const GITHUB = "https://github.com/anatolii-semochko";
const GUIDE = "docs/guide/getting-started/first-system.md";
const COMMAND_TIMEOUT_MIN = 40;
// a place for the forecast - a town centre, nobody's address
const CARD = "My weather";
const PLACE = { latitude: 52.52, longitude: 13.405, name: "Berlin" };

const started = Date.now();
const since = () => `${String(Math.floor((Date.now() - started) / 60_000)).padStart(2)}:${String(Math.floor(((Date.now() - started) / 1000) % 60)).padStart(2, "0")}`;
const log = (text) => console.log(`[${since()}] ${text}`);
const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", env: { ...process.env, GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "safe.directory", GIT_CONFIG_VALUE_0: "*" } }).trim();

// --- what `git clone https://github.com/...` gives: this checkout's commit, under GitHub's name
const env = { ...process.env, DOCKER_BUILDKIT: "1", BUILDKIT_PROGRESS: "plain" };
const gitConfig = [["safe.directory", "*"]];
function serveRepo(name, source, ref) {
  if (PUBLISHED) return null;
  const bare = path.join(WORK, "github", `${name}.git`);
  const commit = git(source, "rev-parse", `${ref}^{commit}`);
  git(source, "clone", "-q", "--bare", source, bare);
  const publish = (c) => git(bare, "update-ref", "refs/heads/main", c);
  publish(commit);
  git(bare, "symbolic-ref", "HEAD", "refs/heads/main");
  gitConfig.push([`url.file://${bare}.insteadOf`, `${GITHUB}/${name}.git`]);
  log(`${name}: ${git(source, "log", "-1", "--format=%h %s", commit)}`);
  return { publish, commit };
}
function applyGitConfig() {
  env.GIT_CONFIG_COUNT = String(gitConfig.length);
  gitConfig.forEach(([k, v], i) => Object.assign(env, { [`GIT_CONFIG_KEY_${i}`]: k, [`GIT_CONFIG_VALUE_${i}`]: v }));
}

/** Types a block of commands into one terminal; the output goes to a file, its end is shown when it fails. */
function type(block, cwd, { input, name = "terminal" } = {}) {
  for (const line of block.split("\n")) log(`$ ${line}`);
  const file = path.join(OUT, `${name}.log`);
  const stream = fs.createWriteStream(file, { flags: "a" });
  return new Promise((resolve, reject) => {
    const sh = spawn("bash", ["-e", "-c", block], { cwd, env });
    let text = "";
    const take = (d) => { text += d; stream.write(d); };
    sh.stdout.on("data", take);
    sh.stderr.on("data", take);
    sh.stdin.end(input ?? "");
    const timer = setTimeout(() => { sh.kill(); take(`\n(stopped after ${COMMAND_TIMEOUT_MIN} min)\n`); }, COMMAND_TIMEOUT_MIN * 60_000);
    sh.on("close", (code) => {
      clearTimeout(timer);
      stream.end();
      if (code === 0) resolve(text);
      else reject(new Error(`the command ended with ${code}:\n${text.split("\n").slice(-40).join("\n")}`));
    });
  });
}
const expect = (ok, what) => { if (!ok) throw new Error(what); log(`ok: ${what}`); };
const setting = (dir, key) => fs.readFileSync(path.join(dir, ".env"), "utf8").match(new RegExp(`^${key}=(.*)$`, "m"))?.[1];
const stacks = []; // [folder, compose files] - stopped at the end
const COMPOSE = "docker compose -f docker-compose.yml -f docker-compose.edgex.yml";

/** No container may be restarting or exited with an error. */
async function healthy(dir) {
  const rows = execFileSync("bash", ["-c", `${COMPOSE} ps -a --format '{{.Name}}|{{.State}}|{{.ExitCode}}|{{.Health}}'`], { cwd: dir, env, encoding: "utf8" }).trim().split("\n");
  const bad = rows.map((r) => r.split("|")).filter(([, state, code, health]) => state === "restarting" || health === "unhealthy" || (state === "exited" && code !== "0"));
  expect(rows.length > 5 && bad.length === 0, `${rows.length} containers, none failed${bad.length ? `: ${bad.map((b) => b.join(" ")).join(", ")}` : ""}`);
}

// --- the browser's part, in the guide's words
async function signIn(b, url, password) {
  await b.open(url);
  await b.until("the sign-in page", "!!document.querySelector('input[type=password], .sidebar')", 60);
  if (await b.js("!document.querySelector('input[type=password]')")) return log("still signed in"); // after a restart
  await b.shot("sign-in");
  await b.fill("Username", "admin");
  await b.fill("Password", password, true);
  await b.click("Login", "button");
  await b.until("signed in", "!document.querySelector('input[type=password]')", 30);
}
const menu = async (b, name) => b.click(name, ".sidebar a, .sidebar .nav-link");

async function addCard(b, url, title, shows) {
  await b.open(`${url}/#/service`);
  await b.click("Config");
  await b.click("Dashboard", "button,[role=tab],.nav-link:not(.sidebar *)");
  await b.click("Component", "button");
  await b.fill("Title", title);
  await b.fill("Shows", shows);
  await b.shot("card");
  await b.click("Add", "button");
  await b.until("the form closes", "!document.querySelector('.modal.show')", 20);
}

async function addWeather(b, url) {
  log("the guide, 4. Add a process");
  await menu(b, "Library");
  await b.click("Processes", "button,.nav-link:not(.sidebar *)");
  await b.fill("Search processes", "weather");
  await b.clickInRowOrCard("Weather Control", "Add process");
  await b.fill("Group", "System");
  await b.shot("add-process");
  await b.click("Create", "button");
  await b.until("the form closes", "!document.querySelector('.modal.show')", 20);

  log("the guide, 5. Tell it where you are");
  await menu(b, "Processes");
  await b.clickInRow("Weather Control", "settings");
  await b.click("Configuration");
  await b.fill("Latitude", PLACE.latitude);
  await b.fill("Longitude", PLACE.longitude);
  await b.fill("Place", PLACE.name);
  await b.shot("settings");
  await b.click("Save", "button");
  await b.until("the settings are saved", "!document.querySelector('.modal.show') || /saved/i.test(document.querySelector('.modal.show').innerText)", 20);

  log("the guide, 6. Put it on the Dashboard");
  await addCard(b, url, CARD, "Weather");
}

async function seeWeather(b, url) {
  await b.open(`${url}/#/dashboard`);
  await b.see(PLACE.name, 60);
  await b.see(CARD);
  // a real temperature, not the dashes of a missing forecast
  await b.until("the weather on the Dashboard", "/-?\\d+([.,]\\d+)?\\s*°/.test(document.querySelector('.ws')?.innerText ?? '')", 60);
  await b.shot("dashboard");
  log(`ok: the Dashboard shows ${JSON.stringify(await b.js("document.querySelector('.ws').innerText.match(/-?\\d+([.,]\\d+)?\\s*°C?/)[0]"))} in ${PLACE.name}`);
}

// what the system itself wrote on its first minutes - for the eye, not a check
async function journal(b, url) {
  await b.open(`${url}/#/logs`);
  await b.until("the logs", "document.querySelectorAll('tbody tr').length > 0", 20).catch(() => {});
  await b.click("Messages", ".nav-link,[role=tab],button");
  await b.shot("messages");
}

const scenarios = {
  // the page "Your first system", from the first command to the picture at its top; then a stop and a start
  async "first-start"(b) {
    const core = serveRepo("rasbora", REPO, REF);
    applyGitConfig();
    const guide = path.join(REPO, GUIDE);
    for (const lang of ["uk", "de", "es"]) {
      const same = JSON.stringify(allBlocks(path.join(REPO, `docs/guide/${lang}/getting-started/first-system.md`))) === JSON.stringify(allBlocks(guide));
      expect(same, `the ${lang} guide has the same commands`);
    }
    const [start] = blocksUnder(guide, /Start it/);
    const said = await type(start, WORK);
    const dir = path.join(WORK, "rasbora");
    stacks.push(dir);
    if (core) expect(git(dir, "rev-parse", "HEAD") === core.commit, "the commit under test is the one started");
    const url = said.match(/Rasbora is ready: (\S+)/)?.[1];
    expect(url, "the command says where to open it");
    const password = (await type(blocksUnder(guide, /Sign in/)[0], dir, { name: "password" })).trim().split("=")[1];
    fs.rmSync(path.join(OUT, "password.log"), { force: true });
    expect(password?.length >= 8, "the guide's command shows the password");
    await healthy(dir);
    await signIn(b, url, password);
    await addWeather(b, url);
    await seeWeather(b, url);
    await journal(b, url);
    log("stop and start again - the data stays");
    await type("make down-all", dir);
    await type("make up-all", dir);
    await healthy(dir);
    await signIn(b, url, password);
    await seeWeather(b, url);
  },

  // the previous release with its data, then the guide's "Update"
  async upgrade(b) {
    const before = option("--from") ?? git(REPO, "tag", "--sort=-v:refname", "--merged", `${REF}^{commit}`, "v*").split("\n").find((t) => git(REPO, "rev-parse", `${t}^{commit}`) !== git(REPO, "rev-parse", `${REF}^{commit}`));
    if (PUBLISHED) throw new Error("upgrade: not with --published");
    const core = serveRepo("rasbora", REPO, REF);
    applyGitConfig();
    core.publish(git(REPO, "rev-parse", `${before}^{commit}`));
    log(`from ${before}`);
    await type(`git clone ${GITHUB}/rasbora.git`, WORK);
    const dir = path.join(WORK, "rasbora");
    stacks.push(dir);
    // 2.0.0 and before made no .env of their own
    if (!fs.existsSync(path.join(dir, "scripts/first-env.sh"))) await type(`cp .env.example .env && ${REPO}/scripts/first-env.sh --fill .`, dir);
    await type("make up-all", dir);
    await type(`${REPO}/scripts/wait-ready.sh ${dir}`, dir);
    const url = `http://localhost:${setting(dir, "UI_PORT")}`;
    const password = setting(dir, "ADMIN_DEFAULT_PASSWORD");
    await signIn(b, url, password);
    await addWeather(b, url);
    // 2.0.0 fetched the first forecast within a minute, and a Dashboard opened sooner kept its dashes
    await new Promise((r) => setTimeout(r, 70_000));
    await seeWeather(b, url);
    core.publish(core.commit);
    log("the guide, Update");
    for (const block of blocksUnder(path.join(REPO, GUIDE), /Update/)) await type(block, dir);
    expect(git(dir, "rev-parse", "HEAD") === core.commit, "the new version is the one started");
    await healthy(dir);
    await signIn(b, url, password);
    await seeWeather(b, url);
  },

  // the aquarium project's README
  async aquarium(b) {
    serveRepo("rasbora", REPO, REF);
    serveRepo("rasbora-aquarium", AQUARIUM, AQUARIUM_REF);
    applyGitConfig();
    await type(blocksUnder(path.join(AQUARIUM, "README.md"), /Quick start/)[0], WORK);
    const dir = path.join(WORK, "rasbora-aquarium");
    stacks.push(dir);
    const url = `http://localhost:${setting(dir, "UI_PORT")}`;
    await healthy(dir);
    await signIn(b, url, setting(dir, "ADMIN_DEFAULT_PASSWORD"));
    await menu(b, "Processes");
    await b.see("Bare Tank", 30);
    await b.shot("processes");
    await b.open(`${url}/#/dashboard`);
    await b.until("the Dashboard with a live water temperature", "/\\d+(\\.\\d+)?\\s*°C/.test(document.querySelector('.body, main, #root').textContent)", 90);
    await b.shot("tank");
  },

  // a project of one's own from the template
  async "new-project"(b) {
    serveRepo("rasbora", REPO, REF);
    applyGitConfig();
    await type(`git clone ${GITHUB}/rasbora.git`, WORK);
    Object.assign(env, { GIT_AUTHOR_NAME: "Install test", GIT_AUTHOR_EMAIL: "test@example.org", GIT_COMMITTER_NAME: "Install test", GIT_COMMITTER_EMAIL: "test@example.org" });
    const said = await type("make new-project", path.join(WORK, "rasbora"), { input: "My Workshop\n../my-workshop\n" });
    const dir = path.join(WORK, "my-workshop");
    stacks.push(dir);
    // its own "Next steps" name the command
    expect(/^ *make up-all/m.test(said), "the generator says how to start it");
    await type("make up-all", dir);
    await type(`${REPO}/scripts/wait-ready.sh ${dir}`, dir);
    const url = `http://localhost:${setting(dir, "UI_PORT")}`;
    await healthy(dir);
    await signIn(b, url, setting(dir, "ADMIN_DEFAULT_PASSWORD"));
    await b.see("My Workshop");
    await addWeather(b, url);
    await seeWeather(b, url);
  },
};

if (!scenarios[scenario]) {
  console.error(`Usage: run.mjs <${Object.keys(scenarios).join(" | ")}> [--ref <git ref>] [--from <tag>] [--aquarium <path>] [--published] [--keep] [--out <folder>]`);
  process.exit(2);
}
const taken = execFileSync("docker", ["ps", "-a", "--format", "{{.Names}}"], { encoding: "utf8" }).split("\n").filter((n) => /^(rasbora|my-workshop)-/.test(n));
if (taken.length > 0) {
  console.error(`Rasbora's containers are on this computer already (${taken.length}). Use scripts/install-test/local.sh - it has a Docker of its own.`);
  process.exit(2);
}

let failed = null;
const browser = await openBrowser(OUT, log);
try {
  log(`scenario: ${scenario}`);
  await scenarios[scenario](browser);
  expect(browser.pageErrors.length === 0, `no errors in the page${browser.pageErrors.length ? `: ${[...new Set(browser.pageErrors)].slice(0, 5).join(" | ")}` : ""}`);
} catch (error) {
  failed = error;
  await browser.shot("end").catch(() => {});
  for (const dir of stacks) {
    try {
      fs.writeFileSync(path.join(OUT, `services-${path.basename(dir)}.log`), execFileSync("bash", ["-c", `${COMPOSE} ps -a; ${COMPOSE} logs --tail 200 --no-color 2>&1`], { cwd: dir, env, maxBuffer: 1 << 28 }));
    } catch { /* the stack was never made */ }
  }
} finally {
  await browser.close();
  if (!KEEP) {
    for (const dir of stacks) try { execFileSync("bash", ["-c", `${COMPOSE} down -v`], { cwd: dir, env, stdio: "ignore" }); } catch { /* nothing to stop */ }
    fs.rmSync(path.join(WORK, "github"), { recursive: true, force: true });
  }
}
log(failed ? `FAILED: ${failed.message}` : `PASSED: ${scenario}`);
log(`pictures and logs: ${OUT}`);
process.exit(failed ? 1 : 0);
