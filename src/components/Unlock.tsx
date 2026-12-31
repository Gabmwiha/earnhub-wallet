import { useState } from 'react';
import { unlockWallet } from '../wallet/core';

export default function Unlock({ onUnlocked }: { onUnlocked: () => void }) {
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true); setErr('');
    try {
      await unlockWallet(password);
      onUnlocked();
    } catch {
      setErr('Wrong password.');
    }
    setBusy(false);
  };

  return (
    <div className="container">
      <h1>EarnHub Wallet</h1>
      <div className="panel">
        <p className="sub">Enter your password to unlock.</p>
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="err">{err}</p>}
        <button onClick={go} disabled={busy || !password}>Unlock</button>
      </div>
    </div>
  );
}
