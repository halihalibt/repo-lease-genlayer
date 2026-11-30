# Stable Studionet lifecycle verification

- Contract: [`0x0AFc1f087cd89d9bD5813E483A8EA6382D58eB65`](https://explorer-studio.genlayer.com/address/0x0AFc1f087cd89d9bD5813E483A8EA6382D58eB65).
- Network: Stable Studionet, chain 61999.
- Source SHA-256: `a55cfb0d99675cd0df35aa7f3f5dbf7d1fddac3a9b26cfe7be78cfa86b5f36f7`.
- [Official GenVM lint](genvm-lint.json) · [Transaction journal and state readback](live.json) · [Independent verification](verification.json).

| Operation | Transaction | Finalized execution |
| --- | --- | --- |
| deploy | [Explorer](https://explorer-studio.genlayer.com/tx/0x04ae9c453a3f33df694b24d98f61d6999794b2309be8641ea2c299d63cf99b2a) | SUCCESS |
| initial-request | [Explorer](https://explorer-studio.genlayer.com/tx/0x4f8d1d177c05e110d5ff8015ee475a0399795d30a5382f2be689ce7e87ab6b07) | SUCCESS |
| initial-prove | [Explorer](https://explorer-studio.genlayer.com/tx/0xa86901c0b4e3956797c00371ca4da556d32513dd12a1c842a65101ea86b9d4e8) | SUCCESS |
| reject-replay | [Explorer](https://explorer-studio.genlayer.com/tx/0x26225e79ca8a164a0cb07a1d11dade8aab91c2e159102b942b284fcecb34e02c) | ERROR — No challenge for caller |
| renewal-request | [Explorer](https://explorer-studio.genlayer.com/tx/0x0cc0074f7ac09309111714abf4c3d9912f1a561ae2b5b83003810f6665e855f8) | SUCCESS |
| renewal-prove | [Explorer](https://explorer-studio.genlayer.com/tx/0x4ac7135d6b2f1d30a334e1d2459e2f08caddec439b9f791c6d46a06d7b9bbdd1) | SUCCESS |
| reject-stale-generation | [Explorer](https://explorer-studio.genlayer.com/tx/0x3c51094c991af36fab143ba980fe140313642bfd9774494ccb64835bca1d8b12) | ERROR — Lease generation changed |
| reject-outsider-release | [Explorer](https://explorer-studio.genlayer.com/tx/0x8826f82e74fd33978915eb0de1eb7acc24951bff59bc58d840e64db0595a683c) | ERROR — Active lease owner required |
| release-renewed | [Explorer](https://explorer-studio.genlayer.com/tx/0x4c8a98369c7009d53d9b6464ca7cf95b362b72b38065dcdac558ccc36353d33d) | SUCCESS |
| reject-duplicate-release | [Explorer](https://explorer-studio.genlayer.com/tx/0xce64ef2d340fae7106e51686a2b9c5b80a93aa6b3bdf8114e8f11fe3dac85862) | ERROR — Active lease owner required |
| successor-request | [Explorer](https://explorer-studio.genlayer.com/tx/0x3800a784a8d5f24f8e5bb558e4ca0215f40646afe851591390657ed3be5561cf) | SUCCESS |
| successor-prove | [Explorer](https://explorer-studio.genlayer.com/tx/0x782f0abda28157e53df26793aaefe6ef239603bdf938b180edfb998930f91f62) | SUCCESS |

The initial wallet acquired generation 1, renewed at generation 2, and released the lease. A second wallet then acquired generation 4. The final readback verified the successor lease and both consumed challenges. Local tests simulate the seven-day cutoff, including reacquisition after expiry.

Run `npm run verify` to re-fetch the deployed source, receipts, calldata, and latest finalized state.
