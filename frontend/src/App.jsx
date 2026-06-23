import React, { useState } from 'react';
import { 
  Globe, 
  ShieldCheck, 
  ShieldAlert, 
  Trash2, 
  ExternalLink, 
  RefreshCw, 
  User, 
  CheckCircle, 
  AlertTriangle,
  Send,
  HelpCircle,
  TrendingDown,
  Building,
  Coins
} from 'lucide-react';
import { useEthicalTrace, formatGen } from './useEthicalTrace';

export default function App() {
  const {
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
    contractAddress
  } = useEthicalTrace();

  // Register Brand Form State
  const [brandName, setBrandName] = useState('');
  const [stakeAmt, setStakeAmt] = useState('10');
  const [registerErr, setRegisterErr] = useState('');

  // Audit Form State (tracked per brand ID)
  const [reportUrls, setReportUrls] = useState({});
  const [auditErr, setAuditErr] = useState({});

  const truncateAddr = (addr) => {
    if (!addr || addr === '0x0000000000000000000000000000000000000000') return 'N/A';
    return addr.slice(0, 6) + '...' + addr.slice(-4);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegisterErr('');

    if (brandName.trim() === '') {
      setRegisterErr('Brand name is required.');
      return;
    }
    const amt = parseFloat(stakeAmt);
    if (isNaN(amt) || amt <= 0) {
      setRegisterErr('Please specify a positive GEN stake amount.');
      return;
    }

    try {
      await registerBrand(brandName, stakeAmt);
      setBrandName('');
      setStakeAmt('10');
    } catch (err) {
      setRegisterErr(err.message || 'Transaction failed');
    }
  };

  const handleAudit = async (e, brandId) => {
    e.preventDefault();
    setAuditErr(prev => ({ ...prev, [brandId]: '' }));

    const url = reportUrls[brandId] || '';
    if (url.trim() === '') {
      setAuditErr(prev => ({ ...prev, [brandId]: 'Please provide a watchdog report URL.' }));
      return;
    }

    try {
      await auditBrand(brandId, url);
      setReportUrls(prev => ({ ...prev, [brandId]: '' }));
    } catch (err) {
      setAuditErr(prev => ({ ...prev, [brandId]: err.message || 'Audit failed' }));
    }
  };

  const handleUrlChange = (brandId, val) => {
    setReportUrls(prev => ({ ...prev, [brandId]: val }));
  };

  // Group brands by status
  const activeBrands = brands.filter(b => b.status === 'ACTIVE');
  const revokedBrands = brands.filter(b => b.status === 'REVOKED');
  const withdrawnBrands = brands.filter(b => b.status === 'WITHDRAWN');

  return (
    <div className="app-container">
      {/* HEADER */}
      <header className="glass-panel">
        <div className="brand-section">
          <span className="brand-logo">🌐</span>
          <div>
            <h1 className="brand-title">EthicalTrace</h1>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Real-time ESG & Human Rights supply Chain Registry</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          {address ? (
            <>
              <div className="wallet-badge" style={{ borderColor: 'var(--accent-crimson)', background: 'rgba(244, 63, 94, 0.05)' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--accent-crimson)', boxShadow: '0 0 8px var(--accent-crimson)' }}></span>
                <span>Studio Connected</span>
              </div>
              <div className="wallet-badge connected">
                <User size={14} style={{ color: 'var(--accent-green)' }} />
                <span>{truncateAddr(address)}</span>
              </div>
            </>
          ) : (
            <button className="btn" style={{ width: 'auto', background: 'rgba(255,255,255,0.05)', borderColor: 'var(--border-color)' }} onClick={connectWallet} disabled={loading}>
              <ShieldCheck size={16} />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>
      </header>

      {/* ERROR PANEL */}
      {error && (
        <div className="glass-panel" style={{ borderLeft: '4px solid var(--accent-crimson)', padding: '16px 20px', marginBottom: '24px', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <ShieldAlert style={{ color: 'var(--accent-crimson)' }} />
          <div>
            <p style={{ fontWeight: '600', color: 'var(--text-primary)' }}>System Error</p>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{error}</p>
          </div>
        </div>
      )}

      {/* MAIN LAYOUT */}
      <div className="dashboard-layout">
        
        {/* SIDEBAR COL */}
        <div className="dashboard-sidebar">
          
          {/* PITCH BANNER */}
          <div className="pitch-banner">
            <h3 className="pitch-title">Why EthicalTrace DIES without GenLayer</h3>
            <p className="pitch-text">
              Conventional smart contracts cannot read raw text from Web2 investigative news links or perform qualitative compliance evaluation. Off-chain auditors or centralized API integrations introduce single points of failure.
              <strong> GenLayer enables EthicalTrace to run natively:</strong> rendering watchdog reports (`web.render`), conducting labor compliance audits (`exec_prompt`), achieving decentralized validator consensus, and slashing stakes or revoking badges instantly on-chain without trusting central dependencies.
            </p>
          </div>

          {/* REGISTER BRAND CARD */}
          <div className="glass-panel">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building size={18} style={{ color: 'var(--accent-crimson)' }} />
              <span>Earn Ethical Badge</span>
            </h2>
            <form onSubmit={handleRegister}>
              <div className="form-group">
                <label>Brand / Subsidiary Name</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Zara, Nike, or Apple"
                  disabled={loading || !address}
                />
              </div>

              <div className="form-group">
                <label>Security Deposit stake (GEN)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={stakeAmt}
                  onChange={(e) => setStakeAmt(e.target.value)}
                  disabled={loading || !address}
                />
              </div>

              {registerErr && (
                <p style={{ color: 'var(--accent-crimson)', fontSize: '13px', marginBottom: '12px', fontWeight: '500' }}>
                  {registerErr}
                </p>
              )}

              <button type="submit" className="btn btn-primary" disabled={loading || !address}>
                <Coins size={16} />
                <span>Register & Stake Deposit</span>
              </button>
              
              {!address && (
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px', textAlign: 'center' }}>
                  * Connect wallet to register your brand.
                </p>
              )}
            </form>
          </div>

          {/* TESTING RESOURCES */}
          <div className="glass-panel" style={{ background: 'rgba(9,10,15,0.4)' }}>
            <h3 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <HelpCircle size={14} />
              <span>Watchdog Audit Sandbox</span>
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
              Test supply chain verification by publishing human rights watchdog investigation drafts on public Notion pages or Gists.
              <br /><br />
              <strong>Labor Abuse Report:</strong> Draft articles detailing sweatshop labor or child exploitation allegations mentioning the target brand.
              <br /><br />
              <strong>Compliant Report:</strong> Draft clean investigative reports or general supply chain articles that do not implicate the brand.
            </p>
          </div>

        </div>

        {/* CONTENT COL */}
        <div className="dashboard-content">
          
          {/* WALL OF SHAME (REVOKED BRANDS) */}
          <div className="glass-panel shame-section">
            <h2 className="shame-title">
              <ShieldAlert size={22} />
              <span>Wall of Shame (Revoked & Slashed)</span>
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              The following brands were found in violation of human rights or labor safety standards by GenLayer AI watchdogs. Their badges have been revoked, and their deposits slashed.
            </p>

            {revokedBrands.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 20px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No slashed brands on the Wall of Shame yet. All registered brands are currently compliant.
              </div>
            ) : (
              <div className="registry-grid">
                {revokedBrands.map((brand) => (
                  <div key={brand.id} className="glass-panel brand-card" style={{ borderColor: 'rgba(244, 63, 94, 0.3)' }}>
                    <div>
                      <div className="brand-card-header">
                        <div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>BRAND #{brand.id}</span>
                          <h3 style={{ fontSize: '1.2rem', marginTop: '2px' }}>{brand.name}</h3>
                          <span className="status-badge revoked" style={{ marginTop: '6px', display: 'inline-block' }}>Revoked & Slashed</span>
                        </div>
                        <span className="stake-badge" style={{ color: 'var(--accent-crimson)', background: 'rgba(244, 63, 94, 0.08)', borderColor: 'rgba(244, 63, 94, 0.2)' }}>
                          Slashed
                        </span>
                      </div>

                      <div className="evidence-block">
                        <span style={{ fontWeight: '700', color: 'var(--accent-crimson)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '4px' }}>
                          Watchdog Evidence (Severity: {brand.severity})
                        </span>
                        "{brand.evidence}"
                      </div>
                    </div>

                    <div className="brand-footer">
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <strong>Report Audit URL:</strong>
                        <a href={brand.report_url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-blue)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', wordBreak: 'break-all' }}>
                          <span>Watchdog Source</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ACTIVE REGISTRY */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '800' }}>Active Verified Registry</h2>
              <button className="btn btn-secondary" style={{ width: 'auto', padding: '6px 12px', fontSize: '0.85rem' }} onClick={fetchBrandsState} disabled={loading}>
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                <span>Reload Registry</span>
              </button>
            </div>

            {activeBrands.length === 0 ? (
              <div className="glass-panel" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <Building size={32} style={{ color: 'var(--text-muted)', marginBottom: '8px' }} />
                <p style={{ fontWeight: '500', color: 'var(--text-secondary)' }}>No active verified brands</p>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Register a brand with a security deposit stake to receive the dynamic ethical badge.</p>
              </div>
            ) : (
              <div className="registry-grid">
                {activeBrands.map((brand) => (
                  <div key={brand.id} className="glass-panel brand-card">
                    <div>
                      <div className="brand-card-header">
                        <div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>BRAND #{brand.id}</span>
                          <h3 style={{ fontSize: '1.2rem', marginTop: '2px' }}>{brand.name}</h3>
                          <span className="status-badge active" style={{ marginTop: '6px', display: 'inline-block' }}>Ethical Badge Active</span>
                        </div>
                        <span className="stake-badge">{formatGen(brand.stake)} GEN</span>
                      </div>

                      <div className="evidence-block clean">
                        <span style={{ fontWeight: '700', color: 'var(--accent-green)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '4px' }}>
                          Compliance Status
                        </span>
                        {brand.evidence}
                      </div>
                    </div>

                    <div className="brand-footer">
                      <form onSubmit={(e) => handleAudit(e, brand.id)}>
                        <div className="form-group" style={{ marginBottom: '8px' }}>
                          <input
                            type="url"
                            placeholder="Watchdog report URL (e.g. Amnesty, HRW)"
                            value={reportUrls[brand.id] || ''}
                            onChange={(e) => handleUrlChange(brand.id, e.target.value)}
                            disabled={loading || !address}
                            style={{ padding: '8px 12px', fontSize: '0.85rem' }}
                          />
                        </div>
                        
                        {auditErr[brand.id] && (
                          <p style={{ color: 'var(--accent-crimson)', fontSize: '12px', marginBottom: '6px' }}>
                            {auditErr[brand.id]}
                          </p>
                        )}

                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button type="submit" className="btn btn-primary" style={{ flex: 1, padding: '8px 16px', fontSize: '0.85rem' }} disabled={loading || !address}>
                            <Send size={12} />
                            <span>Audit Supply Chain</span>
                          </button>

                          {address && brand.address.toLowerCase() === address.toLowerCase() && (
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ width: 'auto', padding: '8px 12px' }}
                              onClick={() => withdrawStake(brand.id)}
                              disabled={loading}
                              title="Retract Badge & Withdraw Stake"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* VOLUNTARILY WITHDRAWN BRANDS */}
          {withdrawnBrands.length > 0 && (
            <div className="glass-panel" style={{ background: 'rgba(255,255,255,0.01)', borderColor: 'var(--border-color)' }}>
              <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>Voluntarily Withdrawn Registry</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {withdrawnBrands.map(brand => (
                  <span key={brand.id} className="wallet-badge" style={{ color: 'var(--text-muted)' }}>
                    {brand.name} (ID: {brand.id})
                  </span>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* TRANSACTION FLOAT CARD */}
      {txHash && (
        <div className="glass-panel status-log-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', fontWeight: '700', color: 'var(--accent-crimson)' }}>
            <RefreshCw size={14} className="animate-spin" />
            <span>GenLayer AI Auditor Tx Log</span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-primary)', marginBottom: '8px' }}>{txStatus}</p>
          <a 
            href={`https://studio.genlayer.com/tx/${txHash}`} 
            target="_blank" 
            rel="noreferrer" 
            style={{ fontSize: '11px', color: 'var(--accent-blue)', textDecoration: 'underline', wordBreak: 'break-all' }}
          >
            Studio Hash: {txHash}
          </a>
        </div>
      )}
    </div>
  );
}
