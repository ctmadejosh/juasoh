import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, stderr, platform } from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import QRCode from "qrcode";
import { caseStudies, createVCard, profile, projects } from "./profile.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const reset = "\u001b[0m";
const cyan = "\u001b[36m";
const bright = "\u001b[1m";
const yellow = "\u001b[33m";

export function parseArgs(args) {
  const options = { action: "menu", color: true };
  for (const arg of args) {
    if (arg === "--help" || arg === "-h") options.action = "help";
    else if (arg === "--version" || arg === "-v") options.action = "version";
    else if (arg === "--qr") options.action = "qr";
    else if (arg === "--projects") options.action = "projects";
    else if (arg === "--work") options.action = "work";
    else if (arg === "--no-color") options.color = false;
    else if (arg === "--vcard") {
      options.action = "vcard";
      options.path = "joshua-asoh.vcf";
    } else if (arg.startsWith("--vcard=")) {
      const path = arg.slice("--vcard=".length);
      if (!path) throw new Error("Provide a file path after --vcard=.");
      options.action = "vcard";
      options.path = path;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function paint(text, ...codes) {
  if (!stdout.isTTY || process.env.NO_COLOR) return text;
  return `${codes.join("")}${text}${reset}`;
}

export function renderCard({ color = true } = {}) {
  const style = color && !process.env.NO_COLOR ? paint : (text) => text;
  const width = 48;
  const row = (text = "", codes = []) => {
    const padded = text.padEnd(width);
    const content = codes.length ? style(padded, ...codes) : padded;
    return `  ${style("║", cyan)} ${content} ${style("║", cyan)}`;
  };
  const top = `  ${style(`╔${"═".repeat(width + 2)}╗`, cyan)}`;
  const divider = `  ${style(`╟${"─".repeat(width + 2)}╢`, cyan)}`;
  const bottom = `  ${style(`╚${"═".repeat(width + 2)}╝`, cyan)}`;
  const lines = [
    "",
    top,
    row("JUASOH / ENGINEERING PROFILE", [bright, cyan]),
    divider,
    row(),
    row(profile.name.toUpperCase(), [bright, yellow]),
    row(profile.role.toUpperCase(), [bright]),
    row(`AT ${profile.company.toUpperCase()}`, [cyan]),
    row(),
    row("PORTFOLIO", [bright, cyan]),
    row(profile.website, [bright]),
    divider,
    row(`${projects.length} PROJECTS, ${caseStudies.length} CASE STUDIES`, [bright]),
    bottom,
    "",
  ];
  return lines.join("\n");
}

function helpText() {
  return `juasoh ${version} — Joshua Asoh's terminal profile card

Usage:
  npx juasoh [option]

Options:
  -h, --help       Show this help
  -v, --version    Show the version
  --projects       List everything I've built, with links
  --work           List my case studies, with links
  --qr             Print a QR code for ${profile.website}
  --vcard[=FILE]   Export a contact card (default: joshua-asoh.vcf)
  --no-color       Disable terminal colors
`;
}

function openUrl(url) {
  let command;
  let args;
  if (platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else if (platform === "darwin") {
    command = "open";
    args = [url];
  } else {
    command = "xdg-open";
    args = [url];
  }

  const child = spawn(command, args, { stdio: "ignore", detached: true });
  child.on("error", (error) => {
    stderr.write(`Could not open the link: ${error.message}\n`);
  });
  child.unref();
}

async function showQr() {
  const qr = await QRCode.toString(profile.website, { type: "terminal", small: true });
  stdout.write(`${qr}\nScan to visit ${profile.website}\n`);
}

async function animateIntro() {
  if (!stdin.isTTY || !stdout.isTTY) return;
  for (const frame of ["|", "/", "-", "\\"]) {
    stdout.write(`\r${paint(frame, cyan)} Preparing your contact card...`);
    await sleep(65);
  }
  stdout.write("\r                                  \r");
}

async function exportVCard(path) {
  await writeFile(path, createVCard(), { flag: "wx" });
  stdout.write(`Contact card saved to ${path}\n`);
}

function wrap(text, width = 72) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

const heading = ({ title, status }) => (status ? `${title} (${status})` : title);

export function renderDetails(item) {
  return [
    "",
    `  ${heading(item)}`,
    `  ${item.context}`,
    "",
    ...wrap(item.description).map((line) => `  ${line}`),
    "",
  ].join("\n");
}

export function renderList(items) {
  return `${items
    .map((item) => [heading(item), ...item.links.map(({ label, url }) => `  ${label}: ${url}`)].join("\n"))
    .join("\n\n")}\n`;
}

async function choose(rl, labels, prompt) {
  while (true) {
    stdout.write("\n");
    labels.forEach((label, index) => stdout.write(`${String(index + 1).padStart(4)}. ${label}\n`));
    const selection = Number((await rl.question(`\n${prompt}`)).trim());
    if (Number.isInteger(selection) && selection >= 1 && selection <= labels.length) return selection - 1;
    stdout.write("Choose a number from the menu.\n");
  }
}

async function browse(rl, items) {
  while (true) {
    const picked = await choose(rl, [...items.map(heading), "Back"], "Choose one to read about: ");
    if (picked === items.length) return;
    const item = items[picked];
    stdout.write(`${renderDetails(item)}\n`);
    const link = await choose(rl, [...item.links.map(({ label, url }) => `${label}: ${url}`), "Back"], "Choose a link to open: ");
    if (link < item.links.length) openUrl(item.links[link].url);
  }
}

const actions = [
  ["See what I've built", (rl) => browse(rl, projects)],
  ["Read my case studies", (rl) => browse(rl, caseStudies)],
  ["Open portfolio", () => openUrl(profile.website)],
  ["Open resume", () => openUrl(profile.resume)],
  ["Open LinkedIn", () => openUrl(profile.linkedin)],
  ["Open GitHub", () => openUrl(profile.github)],
  ["Send email", () => openUrl(`mailto:${profile.email}`)],
  ["Copy email", copyEmail],
  ["Export contact card", () => exportVCard("joshua-asoh.vcf")],
  ["Show portfolio QR code", showQr],
];

async function copyWith(commandName, args) {
  const command = spawn(commandName, args, { stdio: ["pipe", "ignore", "ignore"] });
  let inputError;
  command.stdin.on("error", (error) => {
    inputError = error;
  });
  command.stdin.end(profile.email);
  await new Promise((resolve, reject) => {
    command.on("error", reject);
    command.on("close", (code) => {
      if (code === 0) resolve();
      else reject(inputError || new Error(`${commandName} exited with code ${code}.`));
    });
  });
}

async function copyEmail() {
  if (platform === "win32") await copyWith("clip", []);
  else if (platform === "darwin") await copyWith("pbcopy", []);
  else {
    let lastError;
    for (const [command, args] of [
      ["wl-copy", []],
      ["xclip", ["-selection", "clipboard"]],
    ]) {
      try {
        await copyWith(command, args);
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError) {
      throw new Error(`Clipboard unavailable (${lastError.message}). The address is ${profile.email}.`);
    }
  }
  stdout.write("Email copied to clipboard.\n");
}

async function runMenu() {
  const rl = createInterface({ input: stdin, output: stdout });
  let interrupted = false;
  rl.on("SIGINT", () => {
    interrupted = true;
    rl.close();
  });
  try {
    while (true) {
      const picked = await choose(rl, [...actions.map(([label]) => label), "Quit"], "Choose an option: ");
      if (picked === actions.length) break;
      try {
        await actions[picked][1](rl);
      } catch (error) {
        if (interrupted) throw error;
        stdout.write(`${error.message}\n`);
      }
    }
  } catch (error) {
    if (!interrupted) throw error;
  } finally {
    rl.close();
  }
  stdout.write(interrupted ? "\nSee you online.\n" : "See you online.\n");
}

export async function main(args = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(args);
  } catch (error) {
    stderr.write(`${error.message}\nRun "juasoh --help" for usage.\n`);
    return 2;
  }

  if (options.action === "help") stdout.write(helpText());
  else if (options.action === "version") stdout.write(`${version}\n`);
  else if (options.action === "projects") stdout.write(renderList(projects));
  else if (options.action === "work") stdout.write(renderList(caseStudies));
  else if (options.action === "qr") await showQr();
  else if (options.action === "vcard") await exportVCard(options.path);
  else {
    await animateIntro();
    stdout.write(renderCard({ color: options.color }));
    if (stdin.isTTY && stdout.isTTY) await runMenu();
    else stdout.write("Run in a terminal to choose an action, or use --help for options.\n");
  }
  return 0;
}
