# Stable Studionet verification

- Network: Stable Studionet, chain 61999, RPC `https://studio.genlayer.com/api`.
- Contract: [`0x64ea56aaEA1D5ADb71FEdF7dD049C9D3b51A69C9`](https://explorer-studio.genlayer.com/address/0x64ea56aaEA1D5ADb71FEdF7dD049C9D3b51A69C9).
- Source SHA-256: `3842b481a6c464acf01ba4f3fee273b599d8e37f21bf4582894ade337ac95433`.
- [Official GenVM lint and pinned runner](genvm-lint.json) · [Transaction journal and finalized state](live.json) · [Independent read-only verification](verification.json).

| Operation | Transaction | Finalized execution |
| --- | --- | --- |
| deploy | [Explorer](https://explorer-studio.genlayer.com/tx/0x2429f71d5844a935f587ca6034821a93b4ce64064c93305cec33eb86018516ba) | SUCCESS |
| request-owner | [Explorer](https://explorer-studio.genlayer.com/tx/0xb211065080d4f3050c17c32c7478e8f1658ecfec2d0a5cc4d8f7678cf7bffc2b) | SUCCESS |
| reject-unavailable-marker | [Explorer](https://explorer-studio.genlayer.com/tx/0xc486989e7283f6c42b19173b79c0d0acb98778b50277f660ca32074a22f94749) | ERROR — Public proof marker unavailable |
| reject-wrong-marker | [Explorer](https://explorer-studio.genlayer.com/tx/0xc67baae1b6b8a2411a76313e0178befec100f0ee63689f7fcdbce5fb22914928) | ERROR — Public marker does not match |
| reject-marker-after-publication | [Explorer](https://explorer-studio.genlayer.com/tx/0xe67ade139b2fd3f56fb66962653e4df10526ad8902ef5eb5f26d149b1101db6c) | ERROR — Public marker does not match |
| prove-owner | [Explorer](https://explorer-studio.genlayer.com/tx/0xeb65fcefcd76dcc8bd7ef39fe4b3ba0855806c7caf8c8707180b5d34e0741b47) | SUCCESS |
| reject-replayed-proof | [Explorer](https://explorer-studio.genlayer.com/tx/0x49bbe0e76f4fd1819b7cc94a9b88614e4907bd63df2bd2d2e127ee769685f197) | ERROR — No challenge for caller |
| reject-outsider-release | [Explorer](https://explorer-studio.genlayer.com/tx/0xcac9a30c249bf63a8a8fe0d01c81126db92af39c1a2f5aa825c9c6dec242da6b) | ERROR — Active lease owner required |
| reject-stale-release | [Explorer](https://explorer-studio.genlayer.com/tx/0x7f80ee8af9328c1d80c4e23070c1f187762081597f492d682713bd592a323ba6) | ERROR — Lease generation changed |

All listed transactions used full consensus. Run `npm run verify` for a fresh read-only check of the deployed source, finalized receipts, calldata, expected errors, and final contract state.
