// SPDX-FileCopyrightText: 2026 Alexey Zhokhov
// SPDX-License-Identifier: Apache-2.0

// A tap is a flat set of files that Homebrew reads. This check reads the
// index of the checkout and refuses an entry that is not a regular file
// (a symlink, a submodule or any other mode) and a path that is not a
// plain relative path.

import { spawnSync } from "node:child_process";

// An absolute path keeps the lookup out of PATH, which a checkout can influence.
const GIT = "/usr/bin/git";
const REGULAR_MODES: ReadonlySet<string> = new Set(["100644", "100755"]);

function isSafePath(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.includes("\\")) {
    return false;
  }
  // Control characters are never part of a tap path.
  for (const character of path) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) {
      return false;
    }
  }
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

function listIndex(): string[] {
  const result = spawnSync(GIT, ["ls-files", "--stage", "-z"], { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ls-files failed: ${result.stderr}`);
  }
  return result.stdout.split("\0").filter((record) => record !== "");
}

function violations(records: readonly string[]): string[] {
  const found: string[] = [];
  for (const record of records) {
    const tab = record.indexOf("\t");
    if (tab < 0) {
      found.push(`unreadable index record: ${JSON.stringify(record)}`);
      continue;
    }
    const [mode = "", , stage = ""] = record.slice(0, tab).split(" ");
    const path = record.slice(tab + 1);
    if (stage !== "0") {
      found.push(`${path}: unmerged entry (stage ${stage})`);
    } else if (!REGULAR_MODES.has(mode)) {
      found.push(`${path}: mode ${mode} is not a regular file`);
    } else if (!isSafePath(path)) {
      found.push(`${path}: path is not a plain relative path`);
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
