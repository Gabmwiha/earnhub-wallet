import { useState } from 'react';
import { createWallet, generateSeedPhrase, isValidSeed, isValidPrivateKey } from '../wallet/core';

export default function Onboard({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'start' | 'created' | 'import' | 'password'>('start');
  const [seed, setSeed] = useState('');
  const [input, setInput] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [ack, setAck] = useState(false);
  const [err, setErr] = useState('');

  const startCreate = () => {
    setSeed(generateSeedPhrase(12));
    setMode('created');
  };

  const finish = async () => {
    setErr('');
    if (password.length < 8) return setErr('Password must be at least 8 characters.');
    if (password !== confirm) return setErr('Passwords do not match.');
    if (!ack) return setErr('Please confirm you have backed up your seed phrase.');
    try {
      await createWallet(seed || input, password);
      onDone();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  if (mode === 'start') {
    return (
      <div className="container">
        <h1>EarnHub Wallet</h1>
        <div className="panel">
          <p className="sub">A self-custody wallet. Your keys are generated in your browser and never leave your device.</p>
          <button onClick={startCreate}>Create a new wallet</button>
          <button className="secondary" onClick={() => setMode('import')}>Import existing wallet</button>
        </div>
        <p className="warn">v1 wallet. Keystore lives in this browser's localStorage (encrypted). Clearing browser data loses access unless you have your seed phrase.</p>
      </div>
    );
  }

  if (mode === 'created') {
    const words = seed.split(' ');
    return (
      <div className="container">
        <h1>Your seed phrase</h1>
        <div className="panel">
          <p className="warn">Write these 12 words down in order and store them safely. Anyone with these words owns your wallet. EarnHub cannot recover them.</p>
          <div className="seedgrid">
            {words.map((w, i) => (
              <div key={i} className="seedword">{i + 1}. {w}</div>
            ))}
          </div>
        </div>
        <div className="panel">
          <label>
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} style={{ width: 'auto' }} />{' '}
            I have written down and safely stored my seed phrase
          </label>
          <p className="sub">Next: choose a password to encrypt it on this device.</p>
          <button onClick={() => setMode('password')} disabled={!ack}>Continue</button>
        </div>
      </div>
    );
  }

  if (mode === 'import') {
    const valid = isValidSeed(input) || isValidPrivateKey(input);
    return (
      <div className="container">
        <h1>Import wallet</h1>
        <div className="panel">
          <textarea rows={4} placeholder="12 or 24-word seed phrase, or a 0x private key" value={input} onChange={(e) => setInput(e.target.value)} />
          {input && !valid && <p className="err">Not a valid seed phrase or private key yet.</p>}
          <button onClick={() => setMode('password')} disabled={!valid}>Continue</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>Set your password</h1>
      <div className="panel">
        <p className="sub">Encrypts your seed on this device. You'll need it to unlock the wallet each session.</p>
        <input type="password" placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} />
        <input type="password" placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {err && <p className="err">{err}</p>}
        <button onClick={finish}>Create wallet</button>
      </div>
    </div>
  );
}
