import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import {
  CHAINS, TOKENS, ChainKey, getProvider, getUsdPrice, getTxHistory, sendNative, sendToken, TxRow
} from '../wallet/chain';
import { loadWallet, unlockWallet, deleteWallet } from '../wallet/core';

export default function Dashboard({ onLock }: { onLock: () => void }) {
  const record = loadWallet()!;
  const [chainKey, setChainKey] = useState<ChainKey>('sepolia');
  const [native, setNative] = useState<bigint | null>(null);
  const [usd, setUsd] = useState<number | null>(null);
  const [history, setHistory] = useState<TxRow[]>([]);
  const [tab, setTab] = useState<'send' | 'receive' | 'history'>('send');
  const [tokenSel, setTokenSel] = useState('');
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const chain = CHAINS[chainKey];
  const tokens = TOKENS[chainKey];

  useEffect(() => {
    (async () => {
      setErr('');
      try {
        setNative(await getProvider(chainKey).getBalance(record.address));
        setUsd(await getUsdPrice(chain.native.coingecko));
        setHistory(await getTxHistory(chainKey, record.address));
      } catch (e: any) {
        setErr(e.message);
      }
    })();
  }, [chainKey]);

  const send = async () => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      const password = prompt('Enter your password to sign this transaction:');
      if (!password) { setBusy(false); return; }
      const { signer } = await unlockWallet(password);
      const token = tokens.find((t) => t.symbol === tokenSel);
      const tx = token
        ? await sendToken(signer, chainKey, token.address, to, amount, token.decimals)
        : await sendNative(signer, chainKey, to, amount);
      setMsg(`Sent! Hash: ${tx.hash}`);
      setTo(''); setAmount('');
    } catch (e: any) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const nativeFmt = native !== null ? ethers.formatEther(native) : '...';
  const usdFmt = native !== null && usd !== null ? `~ $${(Number(nativeFmt) * usd).toFixed(2)}` : '';

  return (
    <div className="container">
      <h1>EarnHub Wallet</h1>
      <div>
        {Object.values(CHAINS).map((c) => (
          <span key={c.key} className={`badge ${c.key === chainKey ? 'active' : ''}`} onClick={() => setChainKey(c.key)}>
            {c.name}{!c.rpc ? ' (setup)' : ''}
          </span>
        ))}
      </div>

      <div className="panel">
        <div className="balance">{nativeFmt} {chain.native.symbol}</div>
        <div className="sub">{usdFmt}</div>
        <p className="addr" onClick={() => navigator.clipboard.writeText(record.address)} title="Click to copy">
          {record.address}
        </p>
      </div>

      <div className="panel">
        <span className={`badge ${tab === 'send' ? 'active' : ''}`} onClick={() => setTab('send')}>Send</span>
        <span className={`badge ${tab === 'receive' ? 'active' : ''}`} onClick={() => setTab('receive')}>Receive</span>
        <span className={`badge ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>History</span>

        {tab === 'send' && (
          <div style={{ marginTop: 12 }}>
            {tokens.length > 0 && (
              <select value={tokenSel} onChange={(e) => setTokenSel(e.target.value)}>
                <option value="">{chain.native.symbol} (native)</option>
                {tokens.map((t) => (
                  <option key={t.address} value={t.symbol}>{t.symbol}</option>
                ))}
              </select>
            )}
            <input placeholder="Recipient address (0x...)" value={to} onChange={(e) => setTo(e.target.value)} />
            <input placeholder={`Amount${tokenSel ? ' (token units)' : ` in ${chain.native.symbol}`}`} value={amount} onChange={(e) => setAmount(e.target.value)} />
            {err && <p className="err">{err}</p>}
            {msg && <p className="ok">{msg}</p>}
            <button onClick={send} disabled={busy || !to || !amount}>{busy ? 'Sending...' : 'Send'}</button>
          </div>
        )}

        {tab === 'receive' && (
          <div style={{ marginTop: 12 }}>
            <p className="sub">Share this address to receive funds on {chain.name}:</p>
            <p className="addr">{record.address}</p>
          </div>
        )}

        {tab === 'history' && (
          <div style={{ marginTop: 12 }}>
            {history.length === 0 ? (
              <p className="sub">No history shown — add an Etherscan V2 API key in .env.local, or view on the block explorer.</p>
            ) : (
              <table>
                <tbody>
                  {history.map((t) => (
                    <tr key={t.hash}>
                      <td>
                        {t.from.toLowerCase() === record.address.toLowerCase() ? 'Sent' : 'Received'}
                        <br /><span className="sub">{t.time}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {t.value} {chain.native.symbol}
                        <br /><span className="sub">{t.hash.slice(0, 10)}...</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <button className="danger" onClick={() => { if (confirm('Lock wallet?')) onLock(); }}>Lock</button>
      <button
        className="secondary"
        onClick={() => {
          if (confirm('Remove wallet from this browser? Make sure your seed phrase is backed up first!')) {
            deleteWallet();
            onLock();
          }
        }}
      >
        Remove from device
      </button>
      <p className="sub">v1 — roadmap: hardware wallet support, OS keychain, multi-address, token import UI, gas customization.</p>
    </div>
  );
}
