import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  utimesSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { health } from "../apps/api/health.ts";
test("backup and restore failures clear independently", (t) => {
  const root = mkdtempSync(join(tmpdir(), "fin-health-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "receipts"));
  mkdirSync(join(root, "backup-status"));
  let time = Date.now() / 1000 - 60;
  function mark(name: string) {
    const path = join(root, "backup-status", "backup." + name);
    writeFileSync(path, "");
    time += 2;
    utimesSync(path, time, time);
  }
  mark("verify-failed");
  mark("success");
  assert.match(health(root).warning, /Restore verification failed/);
  mark("backup-failed");
  mark("verified");
  assert.doesNotMatch(health(root).warning, /Restore verification failed/);
  assert.match(health(root).warning, /Backup failed/);
  mark("success");
  assert.doesNotMatch(health(root).warning, /failed/);
});
