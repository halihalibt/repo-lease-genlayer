import json
import sys
import types
import unittest

state = types.SimpleNamespace(sender_address="alice", contract_address="deployment")
gl = types.SimpleNamespace(Contract=object, message=state, message_raw={},
    public=types.SimpleNamespace(write=lambda f: f, view=lambda f: f))
sys.modules["genlayer"] = types.SimpleNamespace(gl=gl, TreeMap=dict, u256=int)
from contracts.repo_lease import RepoLease, marker

REPO = "demo/repository"


class LeaseTest(unittest.TestCase):
    def setUp(self):
        self.book = RepoLease()
        self.book.challenges = {}
        self.book.leases = {}
        self.book.generations = {}
        state.sender_address = "alice"
        gl.message_raw["datetime"] = "2026-11-29T13:00:00Z"
        self.body = b"0"*64
        gl.nondet = types.SimpleNamespace(web=types.SimpleNamespace(
            request=lambda *_a, **_k: types.SimpleNamespace(status=200, body=self.body)))
        gl.eq_principle = types.SimpleNamespace(strict_eq=lambda fetch: fetch())

    def publish(self, nonce="ab"*16):
        self.body = (self.book.request(REPO, nonce)+"\n").encode()

    def test_public_marker_must_match_and_is_consumed(self):
        self.book.request(REPO, "ab"*16)
        with self.assertRaisesRegex(ValueError, "does not match"):
            self.book.prove(REPO)
        self.assertEqual(self.book.get_lease(REPO), "")
        self.publish("cd"*16)
        self.book.prove(REPO)
        self.assertEqual(json.loads(self.book.get_lease(REPO))["generation"], 1)
        with self.assertRaisesRegex(ValueError, "No challenge"):
            self.book.prove(REPO)

    def test_expiry_and_generation_conflict(self):
        self.publish()
        state.sender_address = "bob"
        bob = self.book.request(REPO, "ff"*16)
        state.sender_address = "alice"
        self.book.prove(REPO)
        state.sender_address = "bob"
        self.body = bob.encode()
        with self.assertRaisesRegex(ValueError, "generation changed"):
            self.book.prove(REPO)
        self.publish("ee"*16)
        with self.assertRaisesRegex(ValueError, "another wallet"):
            self.book.prove(REPO)
        gl.message_raw["datetime"] = "2026-11-30T13:00:00Z"
        with self.assertRaisesRegex(ValueError, "expired"):
            self.book.prove(REPO)

    def test_release_binds_owner_and_generation(self):
        self.publish()
        self.book.prove(REPO)
        state.sender_address = "bob"
        with self.assertRaisesRegex(ValueError, "owner required"):
            self.book.release(REPO, 1)
        state.sender_address = "alice"
        with self.assertRaisesRegex(ValueError, "generation changed"):
            self.book.release(REPO, 0)
        self.book.release(REPO, 1)
        self.assertEqual(self.book.get_lease(REPO), "")
        self.assertEqual(self.book.generations[REPO], 2)

    def test_marker_domain_separation(self):
        self.assertNotEqual(marker("one",REPO,"alice","aa",0,10), marker("two",REPO,"alice","aa",0,10))
        self.assertNotEqual(marker("one",REPO,"alice","aa",0,10), marker("one",REPO,"bob","aa",0,10))
