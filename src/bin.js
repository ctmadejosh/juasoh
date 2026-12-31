#!/usr/bin/env node
import { main } from "./cli.js";

// Kept apart from cli.js so it always runs. npx starts it through a link on
// macOS and Linux, where a "was this file run directly?" check says no.
main().then((code) => {
  process.exitCode = code;
}).catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
