# EthicalTrace — Dynamic ESG & Human Rights Supply Chain Verification

EthicalTrace is a dynamic ESG and Human Rights compliance registry. Brands lock a security deposit in native GEN tokens to earn an "Active Ethical Badge". Watchdog investigative reports (Amnesty International, Human Rights Watch, etc.) can be submitted to trigger AI ESG audits. If violations are confirmed, the badge is revoked and the staked deposit is slashed.

---

### 💡 Why EthicalTrace DIES without GenLayer
Conventional blockchains cannot read raw text from Web2 watchdog investigative news links or perform qualitative supply chain compliance evaluation. Off-chain auditors or centralized API integrations introduce single points of failure and oracle dependencies. **GenLayer solves this natively** by rendering watchdog reports (`web.render`), conducting labor compliance audits (`exec_prompt`), achieving decentralized validator consensus, and slashing stakes or revoking badges instantly on-chain.

---

## Core Architecture

1. **Brand Registers & Earns Badge**: Locks native GEN tokens and registers their brand name.
2. **Audit Triggered**: Any user submits a WATCHDOG report URL (e.g. Amnesty, Human Rights Watch).
3. **Smart Contract Audit**:
   - `web.render` extracts the raw text from the Watchdog report URL.
   - `exec_prompt` acts as an **ESG Investigative Auditor**, searching for links between the target brand and labor violations.
   - Evaluates whether violations exist (`violation_found` bool), severity (NONE/LOW/HIGH), and writes a detailed summary.
4. **Custom Semantic ESG Validator**:
   - Compares the binary `violation_found` field between the leader and validator nodes to reach consensus.
   - If consensus confirms a violation, the brand status changes to `"REVOKED"` and the locked stake is slashed (sent to the treasury).
5. **Withdrawal Exits**: Active brands can voluntarily exit and reclaim their stake.

---

## Project Structure

```bash
EthicalTrace/
├── contracts/
│   └── ethicaltrace.py    # Core Intelligent Smart Contract (v0.2.16)
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # Main dashboard panel
│   │   ├── index.css      # Obsidian-crimson ESG stylesheet
│   │   └── useEthicalTrace.js# Custom react hook wrapping the genlayer-js SDK
│   ├── .env               # Environment variable for contract address
│   ├── .npmrc             # Cloud build peer-dependency resolver config
│   ├── package.json       # React + Vite client dependencies
│   └── vite.config.js     # Dev server configuration
└── README.md              # Documentation
```

---

## Step-by-Step Deployment on GenLayer Studio

### 1. Prepare and Copy Contract Code
- Open **GenLayer Studio** (https://studio.genlayer.com).
- Create a new project or contract file named `ethicaltrace.py`.
- Copy and paste the contents of `contracts/ethicaltrace.py` into the studio editor.

### 2. Compile
- Verify the compiler version in the Studio matches `v0.2.16`.
- Click the **Compile** button in the studio and ensure there are no compilation errors.

### 3. Deploy
- Set the deployment parameters (none are required in the constructor).
- Click **Deploy** to deploy the contract.
- Copy the generated contract address (e.g. `0x6dc...`).

---

## Running the Frontend Locally

### 1. Configure the Environment
Navigate to the `frontend/` folder and edit the `.env` file to add your deployed contract address:
```bash
VITE_CONTRACT_ADDRESS="YOUR_DEPLOYED_CONTRACT_ADDRESS_HERE"
```

### 2. Install Dependencies
Open a terminal in the `frontend/` directory and run:
```bash
npm install
```

### 3. Run the Development Server
Launch the local Vite server:
```bash
npm run dev
```
Open your browser and navigate to `http://localhost:3000` to interact with the dashboard.
