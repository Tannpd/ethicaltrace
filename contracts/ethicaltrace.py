# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }

# =============================================================================
#  ethicaltrace.py — Dynamic ESG & Supply Chain Compliance Registry
#  GenLayer Intelligent Contract (v0.2.16)
# =============================================================================

from genlayer import *
import json

class Contract(gl.Contract):
    """
    EthicalTrace — Real-time ESG & Human Rights Supply Chain Verification
    =====================================================================
    Allows brands to stake native GEN tokens to earn an "Active Ethical Badge".
    Watchdog investigative reports (Amnesty, HRW, etc.) can be submitted to
    trigger AI ESG audits. If violations are confirmed, the badge is revoked
    and the staked deposit is slashed.
    """

    # Contract metadata
    contract_owner:            Address
    treasury_address:          Address

    # Monotonic brand counter
    brands_count:              u64

    # State mappings (using sized integer types for generic arguments)
    brand_address:             TreeMap[u64, Address]
    brand_name:                TreeMap[u64, str]
    brand_stake:               TreeMap[u64, u256]
    brand_status:              TreeMap[u64, str]      # "ACTIVE", "REVOKED", "WITHDRAWN"
    brand_severity:            TreeMap[u64, str]      # "NONE", "LOW", "HIGH"
    brand_evidence:            TreeMap[u64, str]      # AI investigative report evidence
    brand_report_url:          TreeMap[u64, str]      # watchdog report URL

    # ═══════════════════════════════════════════════════════════════════
    # CONSTRUCTOR
    # ═══════════════════════════════════════════════════════════════════
    def __init__(self) -> None:
        """
        Constructor. Standard GenLayer initialization.
        Note: TreeMaps are pre-initialized by the VM and must not be assigned here.
        """
        self.contract_owner   = gl.message.sender_address
        self.treasury_address = gl.message.sender_address
        self.brands_count     = 0

    # ═══════════════════════════════════════════════════════════════════
    # PUBLIC METHOD: REGISTER BRAND & LOCK STAKE
    # ═══════════════════════════════════════════════════════════════════
    @gl.public.write.payable
    def register_brand(self, brand_name: str) -> int:
        """
        Brands call this to register in the ESG registry, lock native GEN tokens
        as a security deposit, and receive an Active Ethical Badge status.
        """
        if len(brand_name.strip()) == 0:
            raise UserError("Brand name cannot be empty.")

        stake_val = int(gl.message.value)
        if stake_val <= 0:
            raise UserError("You must deposit a positive GEN stake to register and earn the badge.")

        bid = self.brands_count

        self.brand_address[bid]     = gl.message.sender_address
        self.brand_name[bid]        = brand_name.strip()
        self.brand_stake[bid]       = stake_val
        self.brand_status[bid]      = "ACTIVE"
        self.brand_severity[bid]    = "NONE"
        self.brand_evidence[bid]    = "No ESG watchdogs have flagged violations yet."
        self.brand_report_url[bid]  = ""

        self.brands_count = int(bid) + 1
        return int(bid)

    # ═══════════════════════════════════════════════════════════════════
    # PUBLIC METHOD: AUDIT BRAND (WATCHDOG AI INVESTIGATION)
    # ═══════════════════════════════════════════════════════════════════
    @gl.public.write
    def audit_brand(self, brand_id: int, report_url: str) -> None:
        """
        Anyone can call this to submit a watchdog report URL and run an
        investigative AI supply chain compliance audit on a registered brand.
        """
        if brand_id < 0 or brand_id >= int(self.brands_count):
            raise UserError("Brand does not exist.")

        status = self.brand_status.get(brand_id, "ACTIVE")
        if status != "ACTIVE":
            raise UserError("This brand's badge is no longer active.")

        if len(report_url.strip()) == 0:
            raise UserError("Report URL cannot be empty.")

        brand_name = self.brand_name.get(brand_id, "")

        # ── Non-Deterministic Evaluation Block ────────────────────────
        def leader_fn() -> str:
            # 1. Fetch WATCHDOG report text from URL
            try:
                page_text: str = gl.nondet.web.render(report_url)
            except Exception as render_err:
                return json.dumps({
                    "error": f"URL_FETCH_FAILED: {str(render_err)}",
                    "violation_found": False,
                    "severity": "NONE",
                    "evidence_summary": f"Could not render the watchdog report URL: {str(render_err)}"
                })

            content = page_text.strip()
            if len(content) < 50:
                return json.dumps({
                    "error": "CONTENT_TOO_SHORT",
                    "violation_found": False,
                    "severity": "NONE",
                    "evidence_summary": "The watchdog report page returned empty or insufficient content."
                })

            # Truncate content to fit LLM window safely
            truncated_content = content[:5000]

            # 2. Instruct LLM to act as an ESG Investigative Auditor
            prompt = f"""You are an elite AI ESG Investigative Auditor specializing in supply chain labor standards and human rights compliance.
Your job is to read the watchdog investigative report text and determine if there is direct or indirect evidence implicating the brand '{brand_name}' (or its direct subsidiaries/manufacturing supply chain) in human rights abuses (such as sweatshops, child labor, forced labor, or exploitation).

Watchdog Report Text Content:
--- WATCHDOG REPORT START ---
{truncated_content}
--- WATCHDOG REPORT END ---

Please evaluate the text for:
1. Brand Connection: Does the report mention the brand '{brand_name}' or its subsidiaries/products?
2. Labor Violation: Is there clear evidence of sweatshops, child labor, forced labor, or severe labor exploitation?
3. Severity Assessment:
   - "HIGH": Systematic or documented abuses directly linked to the brand's main supply chain.
   - "LOW": Allegations or indirect links without systematic evidence.
   - "NONE": No violations or brand mentions found.

Determine the final verdict:
- "violation_found": Set to true if a violation (severity HIGH or LOW) is confirmed in the text. Otherwise, set to false.
- "severity": Set to "HIGH", "LOW", or "NONE".
- "evidence_summary": Provide a detailed 2-3 sentence summary of the evidence found, citing specific findings from the text, or explain why no violation was found.

OUTPUT FORMAT:
Respond ONLY with a valid JSON object matching the schema below. Do not wrap in markdown syntax like ```json, do not write explanations outside JSON.
{{
  "violation_found": true | false,
  "severity": "HIGH" | "LOW" | "NONE",
  "evidence_summary": "<Your expert ESG investigative analysis>"
}}"""

            # Run LLM
            raw_output = gl.nondet.exec_prompt(prompt)

            # Clean markdown code blocks if any
            cleaned = raw_output.strip()
            if cleaned.startswith("```"):
                lines = cleaned.split("\n")
                inner_lines = []
                for line in lines[1:]:
                    if line.strip() == "```":
                        break
                    inner_lines.append(line)
                cleaned = "\n".join(inner_lines).strip()

            try:
                parsed = json.loads(cleaned)
                violation = bool(parsed.get("violation_found", False))
                severity = str(parsed.get("severity", "NONE")).strip().upper()
                if severity not in ["HIGH", "LOW", "NONE"]:
                    severity = "NONE"
                evidence = str(parsed.get("evidence_summary", "No analysis provided.")).strip()

                return json.dumps({
                    "violation_found": violation,
                    "severity": severity,
                    "evidence_summary": evidence[:1000]
                })
            except Exception as parse_err:
                return json.dumps({
                    "error": f"JSON_PARSE_FAILED: {str(parse_err)}",
                    "violation_found": False,
                    "severity": "NONE",
                    "evidence_summary": "AI ESG Auditor output was malformed. Evaluation failed."
                })

        def validator_fn(leader_result: str) -> bool:
            """
            Semantic ESG Consensus. Compares the core boolean violation_found
            to reach consensus, ignoring minor wording or severity differences.
            """
            try:
                leader_data = json.loads(leader_result)
            except Exception:
                return False

            if "error" in leader_data:
                allowed_errors = {"URL_FETCH_FAILED", "CONTENT_TOO_SHORT", "JSON_PARSE_FAILED"}
                return any(err in str(leader_data.get("error", "")) for err in allowed_errors)

            validator_raw = leader_fn()
            try:
                validator_data = json.loads(validator_raw)
            except Exception:
                return True  # Agree/abstain if validator node faces a local error

            if "error" in validator_data:
                return True  # Abstain if validator gets network error

            leader_violation = bool(leader_data.get("violation_found", False))
            validator_violation = bool(validator_data.get("violation_found", False))

            # Semantic agreement check on the core boolean violation_found
            return leader_violation == validator_violation

        # Run Consensus Protocol
        consensus_json = gl.vm.run_nondet_unsafe(leader_fn, validator_fn)

        try:
            res = json.loads(consensus_json)
        except Exception as e:
            raise UserError(f"Malformed consensus output: {str(e)}")

        if "error" in res:
            raise UserError(f"Audit failed: {res.get('error')}. {res.get('evidence_summary', '')}")

        violation = bool(res.get("violation_found", False))
        severity  = str(res.get("severity", "NONE")).strip().upper()
        evidence  = str(res.get("evidence_summary", "Audit finished."))

        self.brand_report_url[brand_id] = report_url

        if violation:
            self.brand_status[brand_id]   = "REVOKED"
            self.brand_severity[brand_id] = severity
            self.brand_evidence[brand_id] = evidence

            stake_val = int(self.brand_stake.get(brand_id, 0))
            
            # Reset brand stake first to prevent double-spending / re-entrancy
            self.brand_stake[brand_id] = 0

            # Slash stake and transfer to treasury
            other = gl.get_contract_at(self.treasury_address)
            other.emit_transfer(value=u256(stake_val))
        else:
            # Clean report: keep active and save latest evaluation summary
            self.brand_status[brand_id]   = "ACTIVE"
            self.brand_severity[brand_id] = "NONE"
            self.brand_evidence[brand_id] = f"Latest clean audit: {evidence}"

    # ═══════════════════════════════════════════════════════════════════
    # PUBLIC METHOD: WITHDRAW STAKE & CANCEL BADGE
    # ═══════════════════════════════════════════════════════════════════
    @gl.public.write
    def withdraw_stake(self, brand_id: int) -> None:
        """
        Allows the brand owner to voluntarily withdraw their stake and cancel
        their ethical badge, provided the badge is still active.
        """
        if brand_id < 0 or brand_id >= int(self.brands_count):
            raise UserError("Brand does not exist.")

        status = self.brand_status.get(brand_id, "ACTIVE")
        if status != "ACTIVE":
            raise UserError("Ethical badge is not in active state. Stake cannot be withdrawn.")

        brand_owner = self.brand_address.get(brand_id, Address("0x0000000000000000000000000000000000000000"))
        if gl.message.sender_address != brand_owner:
            raise UserError("Only the brand address owner can withdraw the stake.")

        stake_val = int(self.brand_stake.get(brand_id, 0))
        if stake_val <= 0:
            raise UserError("No stake funds locked.")

        # Zero out the stake and change status to prevent re-entrancy
        self.brand_stake[brand_id]  = 0
        self.brand_status[brand_id] = "WITHDRAWN"
        self.brand_evidence[brand_id] = "Badge voluntarily cancelled by owner. Stake refunded."

        # Refund stake to owner
        other = gl.get_contract_at(brand_owner)
        other.emit_transfer(value=u256(stake_val))

    # ═══════════════════════════════════════════════════════════════════
    # PUBLIC METHOD: SET TREASURY ADDRESS (OWNER ONLY)
    # ═══════════════════════════════════════════════════════════════════
    @gl.public.write
    def set_treasury(self, new_treasury: Address) -> None:
        """
        Allows the contract owner to change the treasury wallet receiving slashed stakes.
        """
        if gl.message.sender_address != self.contract_owner:
            raise UserError("Only the contract owner can change the treasury address.")
        self.treasury_address = new_treasury

    # ═══════════════════════════════════════════════════════════════════
    # READ-ONLY VIEW METHODS
    # ═══════════════════════════════════════════════════════════════════
    @gl.public.view
    def get_brand_count(self) -> int:
        """
        Returns the total number of brands registered.
        """
        return int(self.brands_count)

    @gl.public.view
    def get_brand(self, brand_id: int) -> str:
        """
        Returns a JSON-serialized representation of a brand.
        """
        if brand_id < 0 or brand_id >= int(self.brands_count):
            raise UserError("Brand does not exist.")

        addr      = self.brand_address.get(brand_id, Address("0x0000000000000000000000000000000000000000"))

        return json.dumps({
            "id": brand_id,
            "address": str(addr),
            "name": self.brand_name.get(brand_id, ""),
            "stake": int(self.brand_stake.get(brand_id, 0)),
            "status": self.brand_status.get(brand_id, "ACTIVE"),
            "severity": self.brand_severity.get(brand_id, "NONE"),
            "evidence": self.brand_evidence.get(brand_id, ""),
            "report_url": self.brand_report_url.get(brand_id, "")
        })
