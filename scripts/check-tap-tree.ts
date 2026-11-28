// SPDX-FileCopyrightText: 2026 Alexey Zhokhov
// SPDX-License-Identifier: Apache-2.0

// A tap is a flat set of files that Homebrew reads. This check reads the
// index of the checkout and refuses an entry that is not a regular file
// (a symlink, a submodule or any other mode), a path that is not valid
// UTF-8 or not a plain relative path, and two paths that name the same
// file on a case-insensitive, normalizing filesystem such as macOS.

import { spawnSync } from "node:child_process";

const GIT = "/usr/bin/git";
const REGULAR_MODES: ReadonlySet<string> = new Set(["100644", "100755"]);
const CONTROL_CHARACTER = /\p{Cc}/u;
const STRICT_UTF8 = new TextDecoder("utf-8", { fatal: true });

function isPlainRelativePath(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.includes("\\") || CONTROL_CHARACTER.test(path)) {
    return false;
  }
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

function foldedKey(path: string): string {
  return path.normalize("NFD").toUpperCase().toLowerCase().normalize("NFD");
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
  const seen = new Map<string, string>();
  for (const record of records) {
    let text: string;
    try {
      text = STRICT_UTF8.decode(record);
    } catch {
      found.push(`${JSON.stringify(Buffer.from(record).toString("latin1"))}: path is not valid UTF-8`);
      continue;
    }
    const tab = text.indexOf("\t");
    if (tab < 0) {
      found.push(`unreadable index record: ${JSON.stringify(text)}`);
      continue;
    }
    const [mode = "", , stage = ""] = text.slice(0, tab).split(" ");
    const path = text.slice(tab + 1);
    if (stage !== "0") {
      found.push(`${path}: unmerged entry (stage ${stage})`);
    } else if (!REGULAR_MODES.has(mode)) {
      found.push(`${path}: mode ${mode} is not a regular file`);
    } else if (!isPlainRelativePath(path)) {
      found.push(`${path}: path is not a plain relative path`);
    } else {
      const key = foldedKey(path);
      const earlier = seen.get(key);
      if (earlier !== undefined && earlier !== path) {
        found.push(`${path}: names the same file as ${earlier} on a case-insensitive filesystem`);
      }
      seen.set(key, path);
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
