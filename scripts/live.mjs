import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {harness} from "./network.mjs";

const repo = process.argv[3];
if (!repo) throw Error("Pass the proof repository owner/name");
const {actors, journal, tx, get, finish} = await harness("contracts/repo_lease.py");

async function acquire(label, actor, generation) {
  const nonce = createHash("sha256").update(journal.address + "|" + label).digest("hex").slice(0, 32);
  await tx(label + "-request", "request", [repo, nonce], actor);
  if (journal.steps.some(step => step.label === label + "-prove" && step.receipt)) return;
  const {marker} = JSON.parse(await get("get_challenge", [repo, actors[actor]]));
  if (readFileSync("genlayer-repo-proof.txt", "utf8").trim() !== marker) {
    console.log("PUBLISH " + marker);
    process.exit(0);
  }
  await tx(label + "-prove", "prove", [repo], actor);
  const lease = JSON.parse(await get("get_lease", [repo]));
  assert.equal(lease.owner, actors[actor]);
  assert.equal(lease.generation, generation);
  assert.equal(lease.marker, marker);
  assert.equal(await get("get_challenge", [repo, actors[actor]]), "");
}

await acquire("initial", 0, 1);
await tx("reject-replay", "prove", [repo], 0, "No challenge for caller");
await acquire("renewal", 0, 2);
await tx("reject-stale-generation", "release", [repo, 1], 0, "Lease generation changed");
await tx("reject-outsider-release", "release", [repo, 2], 1, "Active lease owner required");
await tx("release-renewed", "release", [repo, 2]);
await tx("reject-duplicate-release", "release", [repo, 2], 0, "Active lease owner required");
if (!journal.steps.some(step => step.label === "successor-prove")) {
  assert.equal(await get("get_lease", [repo]), "");
}
await acquire("successor", 1, 4);
const lease = JSON.parse(await get("get_lease", [repo]));
assert.equal(lease.owner, actors[1]);
assert.equal(lease.generation, 4);
await finish([["get_lease", [repo]], ...actors.map(actor => ["get_challenge", [repo, actor]])]);
