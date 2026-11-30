# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }

import hashlib
import json
import re
from datetime import datetime, timezone
from genlayer import *

MARKER_PATH = "genlayer-repo-proof.txt"
DAY = 86400


def stamp():
    value = gl.message_raw["datetime"]
    delta = datetime.fromisoformat(value.replace("Z", "+00:00")) - datetime(1970, 1, 1, tzinfo=timezone.utc)
    return delta.days * DAY + delta.seconds


def marker(contract, repo, claimant, nonce, generation, deadline):
    payload = f"repo-lease-1|61999|{contract}|{repo}|{claimant}|{nonce}|{generation}|{deadline}"
    return hashlib.sha256(payload.encode()).hexdigest()


def observe(repo, expected):
    url = "https://raw.githubusercontent.com/" + repo + "/refs/heads/main/" + MARKER_PATH + "?challenge=" + expected
    response = gl.nondet.web.request(url, method="GET")
    if response.status != 200 or not response.body or len(response.body) > 128:
        raise ValueError("Public proof marker unavailable")
    body = response.body.decode("ascii").removesuffix("\n")
    return body == expected


class RepoLease(gl.Contract):
    challenges: TreeMap[str, str]
    leases: TreeMap[str, str]
    generations: TreeMap[str, u256]

    def __init__(self):
        pass

    def _caller(self):
        return str(gl.message.sender_address).lower()

    def _challenge_key(self, repo):
        return repo + "|" + self._caller()

    @gl.public.write
    def request(self, repo: str, nonce: str) -> str:
        if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?/[a-z0-9][a-z0-9._-]{0,99}", repo):
            raise ValueError("Invalid GitHub repository")
        if not re.fullmatch(r"[0-9a-f]{32}", nonce):
            raise ValueError("Expected 16-byte hexadecimal nonce")
        key = self._challenge_key(repo)
        generation = int(self.generations.get(repo, u256(0)))
        prior = json.loads(self.challenges.get(key, "") or "{}")
        if prior.get("nonce") == nonce:
            raise ValueError("Use a fresh nonce")
        deadline = stamp() + DAY
        proof = marker(str(gl.message.contract_address).lower(), repo, self._caller(), nonce, generation, deadline)
        self.challenges[key] = json.dumps({"marker": proof, "deadline": deadline, "generation": generation, "nonce": nonce})
        return proof

    @gl.public.write
    def prove(self, repo: str) -> None:
        key = self._challenge_key(repo)
        raw = self.challenges.get(key, "")
        if not raw:
            raise ValueError("No challenge for caller")
        challenge = json.loads(raw)
        now = stamp()
        if now >= challenge["deadline"]:
            raise ValueError("Challenge expired")
        generation = int(self.generations.get(repo, u256(0)))
        if challenge["generation"] != generation:
            raise ValueError("Challenge generation changed")
        owner = self._caller()
        lease = json.loads(self.leases.get(repo, "") or "{}")
        if lease.get("expires", 0) > now and lease.get("owner") != owner:
            raise ValueError("Lease belongs to another wallet")
        expected = challenge["marker"]

        def fetch():
            return observe(repo, expected)

        if not gl.eq_principle.strict_eq(fetch):
            raise ValueError("Public marker does not match")
        next_generation = generation + 1
        self.challenges[key] = ""
        self.generations[repo] = u256(next_generation)
        self.leases[repo] = json.dumps({"owner": owner, "expires": now + 7 * DAY,
                                       "generation": next_generation, "marker": expected})

    @gl.public.write
    def release(self, repo: str, generation: u256) -> None:
        lease = json.loads(self.leases.get(repo, "") or "{}")
        if lease.get("owner") != self._caller() or lease.get("expires", 0) <= stamp():
            raise ValueError("Active lease owner required")
        if lease["generation"] != int(generation):
            raise ValueError("Lease generation changed")
        self.leases[repo] = ""
        self.generations[repo] = u256(int(generation) + 1)

    @gl.public.view
    def get_challenge(self, repo: str, claimant: str) -> str:
        return self.challenges.get(repo + "|" + claimant.lower(), "")

    @gl.public.view
    def get_lease(self, repo: str) -> str:
        return self.leases.get(repo, "")
