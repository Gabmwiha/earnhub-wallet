import { useState } from 'react';
import Onboard from './components/Onboard';
import Unlock from './components/Unlock';
import Dashboard from './components/Dashboard';
import { loadWallet } from './wallet/core';

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const hasWallet = loadWallet() !== null;

  if (!hasWallet) return <Onboard onDone={() => window.location.reload()} />;
  if (!unlocked) return <Unlock onUnlocked={() => setUnlocked(true)} />;
  return <Dashboard onLock={() => setUnlocked(false)} />;
}
