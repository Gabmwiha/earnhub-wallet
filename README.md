# EarnHub Wallet

A **self-custody crypto wallet** built for Gabriel Chege Mwihaki. Fully client-side: your seed phrase is generated in your browser, encrypted with your password (AES-GCM + PBKDF2, 310k iterations), and **never leaves your device**. No backend. No tracking. You are the sole owner.

Owner: **Gabriel Chege Mwihaki** (@Gabmwiha)

## Features (v1)
- Create wallet (12-word BIP39 seed, standard `m/44'/60'/0'/0/0` derivation)
- Import by seed phrase or private key
- Send/receive native ETH (Sepolia) and POL (Polygon Amoy); mainnet config ready
- ERC-20 token send (USDC/USDT on Ethereum & Polygon mainnet included)
- Balance dashboard with USD estimates (CoinGecko)
- Transaction history (Etherscan V2 API — add your key)
- Password-protected keystore in encrypted localStorage

## Roadmap (v2+)
- Hardware wallet support (Ledger/Trezor)
- OS keychain / WebAuthn PRF instead of localStorage
- Multiple addresses, custom token import UI, gas customization
- "Found funds" claim tracker dashboard

## Run locally
```bash
cp .env.example .env.local   # fill in RPC URLs + Etherscan key (optional)
npm install
npm run dev                  # http://localhost:5173
```

## Deploy (your own site)
1. `npm run build`
2. Deploy the `dist/` folder to **Vercel**, **Netlify**, or **Cloudflare Pages** (free tiers all work — just connect this GitHub repo and it deploys on every push).
3. Add your env vars in the hosting dashboard.

## Security model
- Seed phrase and private keys never touch a server or any network call.
- Encrypted keystore lives in `localStorage` — clearing browser data deletes it (keep your seed phrase safe!).
- This is a v1 wallet. For life-changing sums, use a hardware wallet. Test everything on Sepolia/Amoy first.

## Chains
| Chain | Network | Status |
|---|---|---|
| Ethereum | Sepolia testnet | default |
| Polygon | Amoy testnet | toggle |
| Ethereum | Mainnet | add RPC in .env.local |
| Polygon | Mainnet | add RPC in .env.local |
