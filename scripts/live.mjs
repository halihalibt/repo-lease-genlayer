import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {harness} from "./network.mjs";

const {actors, journal, tx, get, finish} = await harness("contracts/repo_lease.py");
const repo = process.argv[3];
if (!repo) throw Error("Pass the proof repository owner/name");
await tx("request-owner", "request", [repo,"a4f2b11d73094ca2b7c945aca7f82bcc"]);
if (journal.steps.some(step => step.label === "reject-unavailable-marker")) {
  await tx("reject-unavailable-marker", "prove", [repo], 0, "Public proof marker unavailable");
}
await tx("reject-wrong-marker", "prove", [repo], 0, "Public marker does not match");
const expected = JSON.parse(await get("get_challenge",[repo,actors[0]])).marker;
if (readFileSync("genlayer-repo-proof.txt","utf8").trim() !== expected) {
  console.log("Publish challenge marker to public main before resuming:", expected);
  process.exit(0);
}
if (journal.steps.some(step => step.label === "reject-marker-after-publication")) {
  await tx("reject-marker-after-publication", "prove", [repo], 0, "Public marker does not match");
}
await tx("prove-owner", "prove", [repo]);
const lease = JSON.parse(await get("get_lease",[repo]));
assert.equal(lease.owner, actors[0]);
assert.equal(lease.generation, 1);
assert.equal(lease.marker, expected);
assert.ok(lease.expires > 0);
assert.equal(await get("get_challenge",[repo,actors[0]]), "");
await tx("reject-replayed-proof", "prove", [repo], 0, "No challenge for caller");
await tx("reject-outsider-release", "release", [repo,1], 1, "Active lease owner required");
await tx("reject-stale-release", "release", [repo,0], 0, "Lease generation changed");
await finish([["get_lease",[repo]],["get_challenge",[repo,actors[0]]]]);
