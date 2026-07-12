import { useState, useCallback, useEffect } from 'react';
import { createClient, createAccount } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || '';

let _readClient = null;

function getReadClient() {
  if (!_readClient) {
    _readClient = createClient({ chain: studionet });
  }
  return _readClient;
}

function getWriteClient(account) {
  if (typeof account === 'string') {
    return createClient({
      chain: studionet,
      account,
      provider: window.ethereum,
    });
  }
  return createClient({ chain: studionet, account });
}

// Convert Wei (u256) to human readable GEN string
export function formatGen(weiVal) {
  if (!weiVal) return '0';
  try {
    const big = BigInt(weiVal);
    const integerPart = big / 10n**18n;
    const fractionalPart = big % 10n**18n;
    let fractionStr = fractionalPart.toString().padStart(18, '0');
    fractionStr = fractionStr.replace(/0+$/, ''); // Trim trailing zeros
    if (fractionStr === '') {
      return integerPart.toString();
    }
    return `${integerPart}.${fractionStr.slice(0, 4)}`;
  } catch (e) {
    return '0';
  }
}

// Convert human readable GEN input to Wei (u256 BigInt)
export function parseGen(genVal) {
  if (!genVal || genVal.toString().trim() === '') return 0n;
  try {
    const parts = genVal.toString().split('.');
    let integerPart = parts[0] || '0';
    let fractionalPart = parts[1] || '';
    fractionalPart = fractionalPart.slice(0, 18).padEnd(18, '0');
    return BigInt(integerPart) * 10n**18n + BigInt(fractionalPart);
  } catch (e) {
    return 0n;
  }
}

export function useEthicalTrace() {
  const [address, setAddress] = useState('');
  const [glAccount, setGlAccount] = useState(null);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [txHash, setTxHash] = useState('');
  const [txStatus, setTxStatus] = useState('');

  // Connect Wallet (MetaMask or fallback ephemeral account)
  const connectWallet = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      if (typeof window !== 'undefined' && window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
          const addr = accounts[0].toLowerCase();
          
          // Test snap connection. If it fails, fallback to Demo Wallet.
          const client = getWriteClient(addr);
          await client.connect();

          setAddress(addr);
          setGlAccount(addr);
          return; // Success
        } catch (walletErr) {
          console.warn('MetaMask Snap not supported or connection failed, using Demo Wallet:', walletErr);
        }
      }

      // Ephemeral account fallback
      let savedKey = localStorage.getItem('__ethicaltrace_sk');
      let acct;
      if (savedKey) {
        acct = createAccount(savedKey);
      } else {
        acct = createAccount();
        localStorage.setItem('__ethicaltrace_sk', acct.privateKey);
      }
      const addr = acct.address.toLowerCase();
      setAddress(addr);
      setGlAccount(acct);
    } catch (err) {
      console.error('Wallet connection failed:', err);
      setError('Wallet connection failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch all brands and their detailed states
  const fetchBrandsState = useCallback(async () => {
    if (!CONTRACT_ADDRESS) return;
    setLoading(true);
    try {
      const client = getReadClient();
      
      // Get the number of brands
      const rawCount = await client.readContract({
        address: CONTRACT_ADDRESS,
        functionName: 'get_brand_count',
        args: [],
      });
      const count = Number(rawCount);
      
      const fetchedBrands = [];
      for (let i = 0; i < count; i++) {
        const rawBrand = await client.readContract({
          address: CONTRACT_ADDRESS,
          functionName: 'get_brand',
          args: [i],
        });
        const brandObj = JSON.parse(rawBrand);
        fetchedBrands.push(brandObj);
      }
      
      setBrands(fetchedBrands.reverse()); // Show newest first
      setError('');
    } catch (err) {
      console.error('Error fetching brands:', err);
      setError('Failed to fetch brands: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Register Brand (Lock Stake)
  const registerBrand = async (brandName, amountGen) => {
    if (!glAccount || !CONTRACT_ADDRESS) {
      throw new Error('Wallet not connected');
    }
    setLoading(true);
    setError('');
    setTxHash('');
    setTxStatus('Registering brand and locking ESG security deposit...');

    try {
      const client = getWriteClient(glAccount);
      const valueWei = parseGen(amountGen);
      
      if (typeof glAccount === 'string') {
        await client.connect();
      }

      const hash = await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName: 'register_brand',
        args: [brandName.trim()],
        value: valueWei,
      });
      
      setTxHash(hash);
      setTxStatus('Registration broadcasted. Awaiting block inclusion...');

      const receipt = await client.waitForTransactionReceipt({ hash });
      
      const leaderReceipt = receipt.consensus_data?.leader_receipt?.[0];
      if (leaderReceipt && leaderReceipt.execution_result === 'ERROR') {
        const errorMsg = leaderReceipt.genvm_result?.stderr || 'Contract execution error';
        throw new Error(errorMsg);
      }

      setTxStatus('Success! Brand registered with active ethical status.');
      await fetchBrandsState();
      return receipt;
    } catch (err) {
      console.error('Brand registration failed:', err);
      setError(err.message || 'Transaction failed');
      setTxStatus('Failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Run AI Investigative watchdog audit
  const auditBrand = async (brandId, reportUrl) => {
    if (!glAccount || !CONTRACT_ADDRESS) {
      throw new Error('Wallet not connected');
    }
    setLoading(true);
    setError('');
    setTxHash('');
    setTxStatus('Summoning AI ESG investigative nodes to audit watchdog reports...');

    try {
      const client = getWriteClient(glAccount);
      
      if (typeof glAccount === 'string') {
        await client.connect();
      }

      const hash = await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName: 'audit_brand',
        args: [Number(brandId), reportUrl.trim()],
      });
      
      setTxHash(hash);
      setTxStatus('Validators are rendering report content and checking for labor abuse links. This takes 15-30s...');

      const receipt = await client.waitForTransactionReceipt({ hash });
      
      const leaderReceipt = receipt.consensus_data?.leader_receipt?.[0];
      if (leaderReceipt && leaderReceipt.execution_result === 'ERROR') {
        const errorMsg = leaderReceipt.genvm_result?.stderr || 'Audit evaluation error';
        throw new Error(errorMsg);
      }

      setTxStatus('Audit complete! Consensus reached on supply chain status.');
      await fetchBrandsState();
      return receipt;
    } catch (err) {
      console.error('Audit failed:', err);
      setError(err.message || 'Transaction failed');
      setTxStatus('Failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Withdraw Stake (Cancel Badge)
  const withdrawStake = async (brandId) => {
    if (!glAccount || !CONTRACT_ADDRESS) {
      throw new Error('Wallet not connected');
    }
    setLoading(true);
    setError('');
    setTxHash('');
    setTxStatus('Withdrawing security deposit and retracting ethical badge...');

    try {
      const client = getWriteClient(glAccount);
      
      if (typeof glAccount === 'string') {
        await client.connect();
      }

      const hash = await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName: 'withdraw_stake',
        args: [Number(brandId)],
      });
      
      setTxHash(hash);
      setTxStatus('Broadcasting stake retrieval transaction...');

      const receipt = await client.waitForTransactionReceipt({ hash });
      
      const leaderReceipt = receipt.consensus_data?.leader_receipt?.[0];
      if (leaderReceipt && leaderReceipt.execution_result === 'ERROR') {
        const errorMsg = leaderReceipt.genvm_result?.stderr || 'Withdrawal error';
        throw new Error(errorMsg);
      }

      setTxStatus('Stake successfully withdrawn. Ethical badge cancelled.');
      await fetchBrandsState();
      return receipt;
    } catch (err) {
      console.error('Withdrawal failed:', err);
      setError(err.message || 'Transaction failed');
      setTxStatus('Failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (CONTRACT_ADDRESS) {
      fetchBrandsState();
    }
  }, [CONTRACT_ADDRESS, address, fetchBrandsState]);

  return {
    address,
    brands,
    loading,
    error,
    txHash,
    txStatus,
    connectWallet,
    fetchBrandsState,
    registerBrand,
    auditBrand,
    withdrawStake,
    contractAddress: CONTRACT_ADDRESS,
  };
}
