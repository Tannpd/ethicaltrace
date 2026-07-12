# =============================================================================
#  test_ethicaltrace.py — EthicalTrace Contract Integration Test Suite
# =============================================================================

import sys
import os
import json
import unittest
from unittest.mock import MagicMock

# ── Mocking structure to simulate the GenLayer SDK runtime ──────────────────
class MockContractBase:
    pass

class MockMessage:
    def __init__(self, sender="0x1111111111111111111111111111111111111111", value=0):
        self.sender_address = sender
        self.value = value

class MockWeb:
    def __init__(self):
        self.url_to_content = {}
    def render(self, url):
        if "404" in url:
            raise Exception("404 Link Blocked")
        if "empty" in url:
            return ""
        return self.url_to_content.get(url, "Brand Nike was reported using forced child labor in its main factory.")

class MockNondet:
    def __init__(self):
        self.web = MockWeb()
        self.exec_prompt_responses = []
        self.response_index = 0
        
    def exec_prompt(self, prompt):
        if self.response_index < len(self.exec_prompt_responses):
            res = self.exec_prompt_responses[self.response_index]
            self.response_index += 1
            return res
        return json.dumps({
            "violation_found": True,
            "severity": "HIGH",
            "evidence_summary": "Direct child labor violations found in watchdog report."
        })

class MockVM:
    def __init__(self, mock_nondet):
        self.mock_nondet = mock_nondet
    def run_nondet_unsafe(self, leader_fn, validator_fn):
        leader_res = leader_fn()
        consensus = validator_fn(leader_res)
        if consensus:
            return leader_res
        raise RuntimeError("Consensus not reached")

class MockGl:
    def __init__(self):
        self.message = MockMessage()
        self.nondet = MockNondet()
        self.vm = MockVM(self.nondet)
        self.Contract = MockContractBase
        self.public = self._create_public_decorator()

    def _create_public_decorator(self):
        class MockDecorator:
            def __call__(self, func):
                return func
            def __getattr__(self, name):
                return self
        class MockPublic:
            def __init__(self):
                self.view = MockDecorator()
                self.write = MockDecorator()
        return MockPublic()

    def get_contract_at(self, addr):
        mock_other = MagicMock()
        mock_other.emit_transfer = MagicMock()
        return mock_other

class MockTreeMap(dict):
    def get(self, key, default=None):
        return super().get(key, default)

# Inject mock genlayer sdk
mock_genlayer = MagicMock()
mock_genlayer.TreeMap = MockTreeMap
mock_genlayer.Address = str
mock_genlayer.u64 = int
mock_genlayer.u32 = int
mock_genlayer.u256 = int
mock_genlayer.i32 = int
mock_genlayer.gl = MockGl()
mock_genlayer.UserError = Exception

sys.modules['genlayer'] = mock_genlayer

# Adjust path to import the actual contract
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'contracts'))
from ethicaltrace import Contract

class TestEthicalTrace(unittest.TestCase):
    def setUp(self):
        self.contract = Contract()
        self.contract.brands_count = 0
        
        for field, f_type in self.contract.__class__.__annotations__.items():
            if 'TreeMap' in str(f_type):
                setattr(self.contract, field, MockTreeMap())
                
        # Reset Mock SDK state
        mock_genlayer.gl.message = MockMessage()
        mock_genlayer.gl.nondet.exec_prompt_responses = []
        mock_genlayer.gl.nondet.response_index = 0

    def test_payable_registration(self):
        # 1. Simulate brand registering with 5 GEN
        mock_genlayer.gl.message.sender_address = "0x2222222222222222222222222222222222222222"
        mock_genlayer.gl.message.value = 5 * 10**18
        
        bid = self.contract.register_brand("Nike")
        
        self.assertEqual(bid, 0)
        self.assertEqual(self.contract.brand_name[0], "Nike")
        self.assertEqual(self.contract.brand_address[0], "0x2222222222222222222222222222222222222222")
        self.assertEqual(self.contract.brand_stake[0], 5 * 10**18)
        self.assertEqual(self.contract.brand_status[0], "ACTIVE")
        self.assertEqual(self.contract.brands_count, 1)

    def test_withdrawal(self):
        # 1. Register a brand
        mock_genlayer.gl.message.sender_address = "0x2222222222222222222222222222222222222222"
        mock_genlayer.gl.message.value = 5 * 10**18
        bid = self.contract.register_brand("Adidas")
        
        # Mock get_contract_at to track external transfer
        mock_other = MagicMock()
        mock_genlayer.gl.get_contract_at = MagicMock(return_value=mock_other)
        
        # 2. Brand owner withdraws stake
        self.contract.withdraw_stake(bid)
        
        self.assertEqual(self.contract.brand_stake[bid], 0)
        self.assertEqual(self.contract.brand_status[bid], "WITHDRAWN")
        mock_genlayer.gl.get_contract_at.assert_called_with("0x2222222222222222222222222222222222222222")
        mock_other.emit_transfer.assert_called_with(value=5 * 10**18)

    def test_slashing_on_high_severity_violation(self):
        # 1. Register a brand
        mock_genlayer.gl.message.sender_address = "0x3333333333333333333333333333333333333333"
        mock_genlayer.gl.message.value = 10 * 10**18
        bid = self.contract.register_brand("FastFashion")
        
        # Configure mock treasury address
        self.contract.treasury_address = "0x9999999999999999999999999999999999999999"
        mock_other = MagicMock()
        mock_genlayer.gl.get_contract_at = MagicMock(return_value=mock_other)
        
        # Configure mock LLM response indicating violation
        leader_out = json.dumps({
            "violation_found": True,
            "severity": "HIGH",
            "evidence_summary": "Sweatshop labor and human rights abuses confirmed."
        })
        val_out = json.dumps({
            "violation_found": True,
            "severity": "HIGH",
            "evidence_summary": "Confirmed sweatshop labor."
        })
        mock_genlayer.gl.nondet.exec_prompt_responses = [leader_out, val_out]
        
        # 2. Run ESG audit
        self.contract.audit_brand(bid, "https://watchdog.org/report")
        
        # 3. Assert brand status is revoked and stake is slashed (sent to treasury)
        self.assertEqual(self.contract.brand_status[bid], "REVOKED")
        self.assertEqual(self.contract.brand_severity[bid], "HIGH")
        self.assertEqual(self.contract.brand_stake[bid], 0)
        mock_genlayer.gl.get_contract_at.assert_called_with("0x9999999999999999999999999999999999999999")
        mock_other.emit_transfer.assert_called_with(value=10 * 10**18)

    def test_clean_audit(self):
        # 1. Register a brand
        mock_genlayer.gl.message.sender_address = "0x4444444444444444444444444444444444444444"
        mock_genlayer.gl.message.value = 5 * 10**18
        bid = self.contract.register_brand("CleanCorp")
        
        # Configure mock LLM response indicating no violation
        leader_out = json.dumps({
            "violation_found": False,
            "severity": "NONE",
            "evidence_summary": "No labor violations found in report."
        })
        val_out = json.dumps({
            "violation_found": False,
            "severity": "NONE",
            "evidence_summary": "Everything looks clean."
        })
        mock_genlayer.gl.nondet.exec_prompt_responses = [leader_out, val_out]
        
        # 2. Run audit
        self.contract.audit_brand(bid, "https://watchdog.org/clean-report")
        
        # 3. Assert status is active, no slash
        self.assertEqual(self.contract.brand_status[bid], "ACTIVE")
        self.assertEqual(self.contract.brand_severity[bid], "NONE")
        self.assertEqual(self.contract.brand_stake[bid], 5 * 10**18)

    def test_audit_reverts_on_fetch_failure(self):
        # 1. Register a brand
        mock_genlayer.gl.message.sender_address = "0x5555555555555555555555555555555555555555"
        mock_genlayer.gl.message.value = 5 * 10**18
        bid = self.contract.register_brand("ErrorCorp")
        
        # Configure URL fetch error in leader/validator
        leader_out = json.dumps({
            "error": "URL_FETCH_FAILED",
            "violation_found": False,
            "severity": "NONE",
            "evidence_summary": "Could not render URL"
        })
        mock_genlayer.gl.nondet.exec_prompt_responses = [leader_out]
        
        # 2. Auditing must raise an exception (revert the transaction)
        with self.assertRaises(Exception) as context:
            self.contract.audit_brand(bid, "https://watchdog.org/404-report")
            
        self.assertIn("Audit failed: URL_FETCH_FAILED", str(context.exception))
        # Make sure stake remains locked
        self.assertEqual(self.contract.brand_stake[bid], 5 * 10**18)

if __name__ == '__main__':
    unittest.main()
