import assert from "node:assert/strict";
import {createHash, randomBytes} from "node:crypto";
import {existsSync, readFileSync, renameSync, unlinkSync, writeFileSync} from "node:fs";
import {abi, createAccount, createClient} from "genlayer-js";
import {studionet} from "genlayer-js/chains";

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const json = value => JSON.stringify(value, (_, item) => typeof item === "bigint" ? String(item) : item, 2);

function inspect(tx) {
  const leader = [tx.consensus_data?.leader_receipt ?? []].flat().findLast(item => item.mode === "leader");
  return { status:tx.statusName, consensus:tx.result_name, execution:leader?.execution_result ?? tx.txExecutionResultName };
}

function checkTransaction(tx, step, address) {
  const receipt = inspect(tx);
  assert.equal(receipt.status, "FINALIZED", step.label);
  assert.equal(receipt.consensus, "MAJORITY_AGREE", step.label);
  assert.equal(tx.leader_only, false, step.label);
  assert.equal(tx.from_address.toLowerCase(), step.actor, step.label);
  if (step.method === "deploy") {
    assert.equal(tx.data.contract_address.toLowerCase(), address.toLowerCase());
  } else {
    assert.equal(tx.to_address.toLowerCase(), address.toLowerCase());
    const leader = [tx.consensus_data?.leader_receipt ?? []].flat().findLast(item => item.mode === "leader");
    const raw = tx.data?.calldata?.base64 ?? leader?.calldata?.base64;
    const decoded = abi.calldata.decode(Buffer.from(raw, "base64"));
    assert.equal(decoded.get("method") ?? decoded.get(""), step.method);
    const decodedArgs = JSON.stringify(decoded.get("args"), (_, item) =>
      typeof item === "bigint" && item >= BigInt(Number.MIN_SAFE_INTEGER) && item <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(item) : typeof item === "bigint" ? String(item) : item);
    assert.deepEqual(JSON.parse(decodedArgs), step.args);
  }
  if (step.reject) {
    assert.equal(receipt.execution, "ERROR", step.label);
    const history = tx.consensus_history?.consensus_results ?? [];
    const errors = history.flatMap(item => item.leader_result ?? [])
      .filter(item => item.mode === "leader").map(item => item.genvm_result?.stderr ?? "");
    assert.ok(errors.some(error => error.includes(step.reject)), "Unexpected rejection: " + step.label);
    receipt.rejection = step.reject;
  } else {
    assert.equal(receipt.execution, "SUCCESS", step.label);
  }
  return receipt;
}

export async function harness(sourceFile, verify = false) {
  const client = createClient({chain:studionet});
  const source = readFileSync(sourceFile, "utf8");
  const digest = createHash("sha256").update(source).digest("hex");
  const lint = JSON.parse(readFileSync("evidence/v2/genvm-lint.json"));
  assert.equal(lint.source_sha256, digest);
  assert.equal(lint.result.ok, true);
  assert.equal(await client.request({method:"eth_chainId"}), "0xf22f");
  const path = verify ? "evidence/v2/live.json" : process.argv[2];
  if (!path) throw Error("Provide a private local journal path");
  const prior = existsSync(path) ? JSON.parse(readFileSync(path)) : null;
  if (prior) assert.equal(prior.source_sha256, digest);
  const read = async (address, method, args) => {
    const operation = () => client.readContract({address, functionName:method, args, transactionHashVariant:"latest-final"});
    for (let i = 0; i < 4; i += 1) {
      try { return await operation(); } catch (error) {
        if (i === 3 || !/rate limit|429|timeout/i.test(String(error.details ?? error.message))) throw error;
        await wait(12_000);
      }
    }
  };
  if (verify) {
    assert.ok(prior?.complete);
    assert.equal(await client.getContractCode(prior.address), source);
    for (const step of prior.steps) {
      const tx = await client.getTransaction({hash:step.hash});
      assert.deepEqual(checkTransaction(tx, step, prior.address), step.receipt);
    }
    for (const entry of prior.readbacks) {
      assert.equal(await read(prior.address, entry.method, entry.args), entry.value);
    }
    console.log(json({chain:61999, address:prior.address, source_sha256:digest,
      receipts:prior.steps.length, final_readbacks:prior.readbacks.length, verified:true}));
    return;
  }
  if (prior?.complete) process.exit(0);
  const secretPath = path + ".signers";
  if (prior && !existsSync(secretPath)) throw Error("Original temporary signers required");
  const keys = existsSync(secretPath) ? JSON.parse(readFileSync(secretPath)) :
    Array.from({length:2}, () => "0x" + randomBytes(32).toString("hex"));
  if (!existsSync(secretPath)) writeFileSync(secretPath, json(keys), {mode:0o600, flag:"wx"});
  const accounts = keys.map(key => createAccount(key));
  const actors = accounts.map(account => account.address.toLowerCase());
  const writers = accounts.map(account => createClient({chain:studionet, account}));
  const journal = prior ?? {chain:61999, source_sha256:digest, actors, steps:[], readbacks:[]};
  assert.deepEqual(journal.actors, actors);
  const save = () => {
    writeFileSync(path + ".tmp", json(journal) + "\n");
    renameSync(path + ".tmp", path);
  };
  save();
  if (!journal.funded) {
    for (const actor of actors) await client.request({method:"sim_fundAccount", params:[actor,10000]});
    journal.funded = true;
    save();
  }
  async function tx(label, method, args, actor = 0, reject = null) {
    let step = journal.steps.find(item => item.label === label);
    if (!step) {
      const writer = writers[actor];
      const fees = await writer.estimateTransactionFees();
      const hash = method === "deploy" ?
        await writer.deployContract({code:source, args:[], leaderOnly:false, fees}) :
        await writer.writeContract({address:journal.address, functionName:method, args, value:0n, leaderOnly:false, fees});
      step = {label, method, args, actor:actors[actor], hash, reject};
      journal.steps.push(step);
      save();
      console.log("SUBMITTED", label, hash);
    }
    if (step.receipt) return;
    for (let i = 0; i < 150; i += 1) {
      let raw;
      try { raw = await client.getTransaction({hash:step.hash}); }
      catch { await wait(4500); continue; }
      if (["CANCELED","UNDETERMINED"].includes(raw.statusName)) throw Error(raw.statusName + " " + step.hash);
      if (raw.statusName !== "FINALIZED") { await wait(4500); continue; }
      const address = method === "deploy" ? raw.data.contract_address : journal.address;
      step.receipt = checkTransaction(raw, step, address);
      if (method === "deploy") journal.address = address;
      save();
      console.log("VERIFIED", label, step.receipt.execution);
      return;
    }
    throw Error("Finality pending for " + label);
  }
  await tx("deploy", "deploy", []);
  assert.equal(await client.getContractCode(journal.address), source);
  const get = (method,args) => read(journal.address,method,args);
  return {actors, journal, tx, get, async finish(calls) {
    journal.readbacks = [];
    for (const [method,args] of calls) journal.readbacks.push({method,args,value:await get(method,args)});
    journal.complete = true;
    save();
    unlinkSync(secretPath);
  }};
}
