import { ethers } from 'ethers';

export type ChainKey = 'sepolia' | 'amoy' | 'ethereum' | 'polygon';

export type ChainConfig = {
  key: ChainKey;
  name: string;
  rpc: string;
  chainId: number;
  explorer: string;
  native: { symbol: string; coingecko: string };
  isTestnet: boolean;
};

const env = (k: string, fallback: string) => ((import.meta.env as any)[k] as string | undefined) || fallback;

export const CHAINS: Record<ChainKey, ChainConfig> = {
  sepolia: {
    key: 'sepolia', name: 'Ethereum Sepolia',
    rpc: env('VITE_RPC_ETHEREUM_SEPOLIA', 'https://rpc.sepolia.org'),
    chainId: 11155111, explorer: 'https://sepolia.etherscan.io',
    native: { symbol: 'ETH', coingecko: 'ethereum' }, isTestnet: true
  },
  amoy: {
    key: 'amoy', name: 'Polygon Amoy',
    rpc: env('VITE_RPC_POLYGON_AMOY', 'https://rpc-amoy.polygon.technology'),
    chainId: 80002, explorer: 'https://amoy.polygonscan.com',
    native: { symbol: 'POL', coingecko: 'polygon-ecosystem-token' }, isTestnet: true
  },
  ethereum: {
    key: 'ethereum', name: 'Ethereum Mainnet',
    rpc: env('VITE_RPC_ETHEREUM_MAINNET', ''),
    chainId: 1, explorer: 'https://etherscan.io',
    native: { symbol: 'ETH', coingecko: 'ethereum' }, isTestnet: false
  },
  polygon: {
    key: 'polygon', name: 'Polygon Mainnet',
    rpc: env('VITE_RPC_POLYGON_MAINNET', ''),
    chainId: 137, explorer: 'https://polygonscan.com',
    native: { symbol: 'POL', coingecko: 'polygon-ecosystem-token' }, isTestnet: false
  }
};

// Well-known tokens (mainnet addresses — double-check before moving real funds)
export const TOKENS: Record<ChainKey, { symbol: string; address: string; decimals: number }[]> = {
  sepolia: [],
  amoy: [],
  ethereum: [
    { symbol: 'USDC', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
    { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 }
  ],
  polygon: [
    { symbol: 'USDC', address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6 },
    { symbol: 'USDT', address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 }
  ]
};

export function getProvider(chain: ChainKey): ethers.JsonRpcProvider {
  const cfg = CHAINS[chain];
  if (!cfg.rpc) throw new Error(`${cfg.name} RPC not configured. Add it to .env.local and redeploy.`);
  return new ethers.JsonRpcProvider(cfg.rpc);
}

const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)'
];

export async function getNativeBalance(chain: ChainKey, address: string): Promise<bigint> {
  return getProvider(chain).getBalance(address);
}

export async function getTokenBalance(
  chain: ChainKey, token: { address: string; decimals: number }, address: string
): Promise<bigint> {
  const c = new ethers.Contract(token.address, ERC20_ABI, getProvider(chain));
  return c.balanceOf(address);
}

export async function sendNative(
  signer: ethers.Wallet, chain: ChainKey, to: string, amount: string
): Promise<ethers.TransactionResponse> {
  return signer.connect(getProvider(chain)).sendTransaction({ to, value: ethers.parseEther(amount) });
}

export async function sendToken(
  signer: ethers.Wallet, chain: ChainKey, tokenAddress: string, to: string, amount: string, decimals: number
): Promise<ethers.TransactionResponse> {
  const c = new ethers.Contract(tokenAddress, ERC20_ABI, signer.connect(getProvider(chain)));
  return c.transfer(to, ethers.parseUnits(amount, decimals));
}

export async function getUsdPrice(coingeckoId: string): Promise<number | null> {
  try {
    const base = env('VITE_PRICE_API_BASE', 'https://api.coingecko.com/api/v3');
    const res = await fetch(`${base}/simple/price?ids=${coingeckoId}&vs_currencies=usd`);
    const j = await res.json();
    return j[coingeckoId]?.usd ?? null;
  } catch {
    return null;
  }
}

export type TxRow = { hash: string; from: string; to: string; value: string; time: string };

export async function getTxHistory(chain: ChainKey, address: string): Promise<TxRow[]> {
  const apiKey = env('VITE_ETHERSCAN_API_KEY', '');
  if (!apiKey) return [];
  try {
    const cfg = CHAINS[chain];
    const url = `https://api.etherscan.io/v2/api?chainid=${cfg.chainId}&module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&sort=desc&page=1&offset=25&apikey=${apiKey}`;
    const res = await fetch(url);
    const j = await res.json();
    if (j.status !== '1') return [];
    return (j.result as any[]).map((t) => ({
      hash: t.hash,
      from: t.from,
      to: t.to,
      value: ethers.formatEther(t.value),
      time: new Date(Number(t.timeStamp) * 1000).toLocaleString()
    }));
  } catch {
    return [];
  }
}
