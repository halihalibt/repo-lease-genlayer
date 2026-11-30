# Repo Lease

Repo Lease issues a short-lived, wallet-bound attestation that a fresh marker appeared on a public GitHub repository's main branch. A service can require an active lease before associating a repository with an on-chain wallet. Repository administrators can delegate publication of the marker to a maintainer as part of their own control process.

## Calls

1. `request("owner/repo", "a4f2b11d73094ca2b7c945aca7f82bcc")` creates a challenge. For each request use a freshly generated 16-byte hex nonce. Retrieve the marker with `get_challenge(repo, wallet)`.
2. Publish the exact returned lowercase digest in `genlayer-repo-proof.txt` at the root of public `main`.
3. Call `prove(repo)` from the requesting wallet within 24 hours. GenLayer validators independently fetch the fixed GitHub Raw URL and compare whether the exact marker is present. Successful proof consumes the challenge and grants a seven-day lease.
4. Read `get_lease(repo)` and compare its Unix `expires` time with current UTC. The last lease record remains readable after expiry. A lease is active strictly before `expires`. At the exact timestamp or later, any wallet with a valid fresh proof may claim the repository. An active owner can release with the current generation. Proof and release increment the generation and invalidate earlier challenges. Expiry alone leaves the generation unchanged.

A marker proves publication at the consensus observation time. It does not identify a GitHub user, establish a legal owner, prove current control after a change, or cover private repositories. A lease can remain valid until expiry after GitHub access changes. A wrong marker, unavailable source, or validator disagreement leaves the lease unchanged. The proof requires transaction time strictly before the recorded 24-hour deadline. GitHub Raw responses may lag a commit, so the public marker can take time to become visible to validators. The public demonstration marker is an example from the on-chain run.

## Reproduce

Use Node.js 22+ and Python 3.11+. Run `npm ci`, `npm test`, and `genvm-lint check contracts/repo_lease.py --json`. Use `npm run verify` to recheck the published deployment and evidence read-only. For a new deployment use a public test repository under your control. Set its marker file to 64 zero digits, then run `npm run live -- /tmp/repo-lease-live.json owner/repo`. The script deploys, requests a challenge and exercises rejection with the placeholder. Replace the marker with the printed digest, publish to public main, and resume using the same journal. The script uses disposable wallets and faucet test GEN for Stable Studionet fees.

## Stable Studionet example

The demo wallet requested a challenge for `halihalibt/repo-lease-genlayer`. The [published marker revision](https://github.com/halihalibt/repo-lease-genlayer/blob/3c2399bba79b475b1e7af4c7fdc8be5c9e4fc2ce/genlayer-repo-proof.txt) enabled a successful full-consensus proof. The finalized record contains generation 1, the claimant wallet, the exact marker, and the lease expiry. The challenge was consumed.

The live checks cover a wrong marker, replay of a consumed challenge, outsider release, and stale-generation release. The journal also preserves an unavailable-marker receipt and an additional mismatch observed after the publication commit. Public Raw responses can take time to reflect updates across fetchers. Local tests simulate transaction time to cover the second before expiry, a different claimant at the exact seven-day cutoff, challenge expiry, successful release, and stale generation rejection.

[Deployment, transactions, and verification](evidence/README.md)

## Lifecycle limitations

The deployed version stores an empty string after consuming a challenge. A later request by that same wallet for the same repository attempts to parse the empty value as JSON and fails. This blocks both same-wallet renewal and same-wallet reacquisition after expiry. A successful release similarly leaves an empty lease value, which blocks a later proof, including proof by another wallet. The local suite records these three scenarios as expected failures for this deployed version.
