// SPDX-FileCopyrightText: 2026 Alexey Zhokhov
// SPDX-License-Identifier: Apache-2.0

// A tap is a flat set of files that Homebrew reads. This check reads the
// index of the checkout and refuses an entry that is not a regular file
// (a symlink, a submodule or any other mode), a path that is not plain
// printable ASCII or not a relative path, two paths that name the same
// file on a case-insensitive filesystem such as macOS, and tap metadata files
// (tap_migrations.json, formula_renames.json, aliases) that redirect formula
// names.
//
// Rule: every tracked path is printable ASCII (0x20 to 0x7e). Homebrew
// formula and cask names are ASCII, so nothing legitimate is refused. ASCII
// has no normalization forms and a single case mapping, so toLowerCase is a
// complete case fold and two paths collide exactly when their lowercase forms
// are equal. Unicode folding (ss for U+00DF, U+1E9E and so on) is never needed.

import { spawnSync } from "node:child_process";

const GIT = "/usr/bin/git";
const REGULAR_MODES: ReadonlySet<string> = new Set(["100644", "100755"]);
const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const REDIRECT_METADATA_NAMES: ReadonlySet<string> = new Set([
  "tap_migrations.json",
  "formula_renames.json",
  "aliases",
]);

// Paths come from the pull request: print them escaped so a name cannot add
// lines or workflow commands to the log.
function show(value: string): string {
  return JSON.stringify(value).replace(/[^\x20-\x7e]/g, (character) => `\\x${character.charCodeAt(0).toString(16).padStart(2, "0")}`);
}

function isPlainRelativePath(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.includes("\\")) {
    return false;
  }
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

function listIndex(): Uint8Array[] {
  const result = spawnSync(GIT, ["ls-files", "--stage", "-z"], { maxBuffer: 1 << 28 });
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr.toString("utf8")}`);
  }
  const output = new Uint8Array(result.stdout);
  const records: Uint8Array[] = [];
  let start = 0;
  for (let index = 0; index < output.length; index += 1) {
    if (output[index] === 0) {
      if (index > start) {
        records.push(output.subarray(start, index));
      }
      start = index + 1;
    }
  }
  return records;
}

function violations(records: readonly Uint8Array[]): string[] {
  const found: string[] = [];
  const files = new Map<string, string>();
  const directories = new Map<string, string>();
  for (const record of records) {
    // latin1 maps every byte to one character, so a non-ASCII byte is visible
    // to the ASCII rule and no byte sequence can be misread as ASCII.
    const text = Buffer.from(record).toString("latin1");
    const tab = text.indexOf("\t");
    if (tab < 0) {
      found.push(`unreadable index record: ${show(text)}`);
      continue;
    }
    const [mode = "", , stage = ""] = text.slice(0, tab).split(" ");
    const path = text.slice(tab + 1);
    if (stage !== "0") {
      found.push(`${show(path)}: unmerged entry (stage ${show(stage)})`);
    } else if (!REGULAR_MODES.has(mode)) {
      found.push(`${show(path)}: mode ${show(mode)} is not a regular file`);
    } else if (!PRINTABLE_ASCII.test(path)) {
      found.push(`${show(path)}: path is not printable ASCII`);
    } else if (!isPlainRelativePath(path)) {
      found.push(`${show(path)}: path is not a plain relative path`);
    } else {
      const key = path.toLowerCase();
      const earlier = files.get(key) ?? directories.get(key);
      if (earlier !== undefined && earlier !== path) {
        found.push(`${show(path)}: names the same file as ${show(earlier)} on a case-insensitive filesystem`);
      }
      files.set(key, path);
      const parts = path.split("/");
      if (REDIRECT_METADATA_NAMES.has((parts[0] ?? "").toLowerCase())) {
        found.push(`${show(path)}: tap metadata that redirects formula names is not allowed`);
      }
      for (let depth = 1; depth < parts.length; depth += 1) {
        const directory = parts.slice(0, depth).join("/");
        const file = files.get(directory.toLowerCase());
        if (file !== undefined) {
          found.push(`${show(path)}: lies under ${show(file)}, which is a file on a case-insensitive filesystem`);
        }
        directories.set(directory.toLowerCase(), directory);
      }
    }
  }
  return found;
}

const records = listIndex();
if (records.length === 0) {
  console.error("check-tap-tree: the checkout tracks no files");
  process.exit(1);
}
const found = violations(records);
if (found.length > 0) {
  for (const line of found) {
    console.error(`check-tap-tree: ${line}`);
  }
  process.exit(1);
}
console.log(`check-tap-tree: ${records.length} tracked entries are regular files`);
