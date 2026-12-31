import { ethers } from 'ethers';
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic, wordlist } from '@scure/bip39';
import { HDKey } from '@scure/bip32';

const STANDARD_PATH = "m/44'/60'/0'/0/0"; // BIP44 standard Ethereum derivation

/**
 * SECURITY MODEL (v1):
 * - Seed phrase generated client-side using audited libs (@scure/bip39).
 * - It never leaves the browser. No analytics, no network call carries it.
 * - Stored encrypted (AES-GCM, Web Crypto) in localStorage, keyed by a
 *   password-derived key (PBKDF2, 310k iterations).
 * - v2 roadmap: OS keychain (WebAuthn PRF), hardware wallet support.
 */

export type WalletRecord = {
  address: string;
  encryptedSeed: string; // AES-GCM ciphertext (iv-prefixed), base64
  salt: string;          // PBKDF2 salt, base64
  createdAt: number;
};

const STORE_KEY = 'earnhub.wallet.v1';

export function generateSeedPhrase(words: 12 | 24 = 12): string {
  const strength = words === 12 ? 128 : 256;
  return generateMnemonic(wordlist, strength);
}

export function isValidSeed(mnemonic: string): boolean {
  try {
    const normalized = mnemonic.trim().toLowerCase().split(/\s+/).join(' ');
    return validateMnemonic(normalized, wordlist);
  } catch {
    return false;
  }
}

export function isValidPrivateKey(pk: string): boolean {
  try {
    new ethers.SigningKey(pk.startsWith('0x') ? pk : '0x' + pk);
    return true;
  } catch {
    return false;
  }
}

function walletFromSeed(mnemonic: string) {
  const seed = mnemonicToSeedSync(mnemonic);
  const hd = HDKey.fromMasterSeed(seed).derive(STANDARD_PATH);
  const pk = ethers.hexlify(hd.privateKey!);
  return { wallet: new ethers.Wallet(pk) };
}

function walletFromPrivateKey(pk: string) {
  return { wallet: new ethers.Wallet(pk) };
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function b64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}
function unb64(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export async function encryptSeed(secret: string, password: string): Promise<{ encryptedSeed: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret));
  const packed = new Uint8Array(iv.length + ct.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ct), iv.length);
  return { encryptedSeed: b64(packed), salt: b64(salt) };
}

export async function decryptSeed(record: WalletRecord, password: string): Promise<string> {
  const packed = unb64(record.encryptedSeed);
  const iv = packed.slice(0, 12);
  const ct = packed.slice(12);
  const key = await deriveKey(password, unb64(record.salt));
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}

export async function createWallet(seedOrPk: string, password: string): Promise<WalletRecord> {
  const isSeed = seedOrPk.trim().split(/\s+/).length >= 12;
  const { wallet } = isSeed
    ? walletFromSeed(seedOrPk.trim().toLowerCase().split(/\s+/).join(' '))
    : walletFromPrivateKey(seedOrPk.trim());
  const { encryptedSeed, salt } = await encryptSeed(seedOrPk.trim(), password);
  const record: WalletRecord = { address: wallet.address, encryptedSeed, salt, createdAt: Date.now() };
  localStorage.setItem(STORE_KEY, JSON.stringify(record));
  return record;
}

export function loadWallet(): WalletRecord | null {
  const raw = localStorage.getItem(STORE_KEY);
  return raw ? (JSON.parse(raw) as WalletRecord) : null;
}

export function deleteWallet(): void {
  localStorage.removeItem(STORE_KEY);
}

/** Unlocks the wallet for the current session (in-memory signer). */
export async function unlockWallet(password: string): Promise<{ address: string; signer: ethers.Wallet }> {
  const record = loadWallet();
  if (!record) throw new Error('No wallet found');
  const secret = await decryptSeed(record, password);
  const isSeed = secret.trim().split(/\s+/).length >= 12;
  const { wallet } = isSeed ? walletFromSeed(secret) : walletFromPrivateKey(secret);
  if (wallet.address !== record.address) throw new Error('Keystore integrity check failed');
  return { address: wallet.address, signer: wallet };
}
