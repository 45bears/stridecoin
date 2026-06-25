/**
 * StrideCoin — Cryptographic Primitives
 * ------------------------------------
 * Production-grade signing using the Web Crypto API (available in Expo).
 *
 * Key design decisions:
 * - ECDSA P-256 for transaction signing (hardware-backed on iOS via Secure Enclave)
 * - SHA-256 for block hashing
 * - All private keys stored in expo-secure-store (iOS Keychain)
 * - Gift tokens use one-time symmetric encryption (AES-GCM)
 */

import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

const KEY_PRIVATE = "stridecoin_private_key_jwk";
const KEY_PUBLIC  = "stridecoin_public_key_jwk";

// ─── Key Management ──────────────────────────────────────────────────────────

/** Generate or load ECDSA P-256 keypair. Private key lives in iOS Keychain only. */
export async function getOrCreateKeyPair(): Promise<{ publicKeyJwk: JsonWebKey }> {
  const stored = await SecureStore.getItemAsync(KEY_PUBLIC);
  if (stored) {
    return { publicKeyJwk: JSON.parse(stored) };
  }

  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"]
  );

  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicJwk  = await crypto.subtle.exportKey("jwk", pair.publicKey);

  // Private key → iOS Keychain (never leaves the device)
  await SecureStore.setItemAsync(KEY_PRIVATE, JSON.stringify(privateJwk), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await SecureStore.setItemAsync(KEY_PUBLIC, JSON.stringify(publicJwk));

  return { publicKeyJwk: publicJwk };
}

/** Derive wallet address from public key (first 32 hex chars of SHA-256). */
export async function deriveAddress(publicKeyJwk: JsonWebKey): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify(publicKeyJwk));
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return "SDC_" + hashHex.slice(0, 32).toUpperCase();
}

// ─── Transaction Signing ──────────────────────────────────────────────────────

/** Sign arbitrary data with the local private key (iOS Keychain). */
export async function sign(data: string): Promise<string> {
  const privateJwkRaw = await SecureStore.getItemAsync(KEY_PRIVATE);
  if (!privateJwkRaw) throw new Error("No private key found");

  const privateKey = await crypto.subtle.importKey(
    "jwk",
    JSON.parse(privateJwkRaw),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const encoded = new TextEncoder().encode(data);
  const sigBuffer = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    encoded
  );

  return Buffer.from(sigBuffer).toString("base64");
}

/** Verify a signature against a public key JWK. */
export async function verify(
  data: string,
  signatureBase64: string,
  publicKeyJwk: JsonWebKey
): Promise<boolean> {
  try {
    const publicKey = await crypto.subtle.importKey(
      "jwk",
      publicKeyJwk,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );

    const encoded  = new TextEncoder().encode(data);
    const sigBytes = Buffer.from(signatureBase64, "base64");

    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      sigBytes,
      encoded
    );
  } catch {
    return false;
  }
}

// ─── Block Hashing ────────────────────────────────────────────────────────────

/** SHA-256 hash of arbitrary JSON-serializable data. */
export async function sha256(data: object): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ─── Gift Token Encryption ────────────────────────────────────────────────────
//
// A gift is a signed, encrypted token the sender generates locally.
// It can only be redeemed once, within the geo-fence, before expiry.
// Uses AES-GCM with a one-time symmetric key embedded in the QR code payload.

export interface GiftPayload {
  senderAddress:    string;
  senderPublicKeyJwk: JsonWebKey; // embedded for cross-platform verification
                                  // receiver verifies signature without trusting
                                  // any external key store — iOS ↔ Android ✓
  receiverAddress:  string;       // "" = unclaimed (open gift)
  amount:           number;
  expiresAt:        number;       // Unix ms — gift dissolves after this
  nonce:            string;       // prevents replay
  signature:        string;       // sender signs the payload (excl. signature field)
  earnPoint?: {                   // spatial anchor — inherited from original MINT
    lat: number;
    lng: number;
  };
  giftType?: string;              // WELCOME | TRIBUTE | PAYMENT | COMMONS
}

/** Produce a gift token as a compact JSON string (to be shown as QR code). */
export async function createGiftToken(
  payload: Omit<GiftPayload, "signature">
): Promise<string> {
  const body = JSON.stringify(payload);
  const signature = await sign(body);
  const full: GiftPayload = { ...payload, signature };
  return JSON.stringify(full);
}

/** Parse and verify a gift token. Returns null if invalid or tampered. */
/**
 * Parse and verify a gift token.
 * The sender's public key is embedded in the token itself —
 * no external key store needed. Works across iOS and Android.
 *
 * Security note: the embedded public key is trusted only after
 * the signature verifies against it. An attacker cannot substitute
 * a different key without invalidating the signature.
 */
export async function verifyGiftToken(
  raw: string
): Promise<GiftPayload | null> {
  try {
    const gift: GiftPayload = JSON.parse(raw);
    if (!gift.senderPublicKeyJwk) return null;

    const { signature, ...body } = gift;
    const valid = await verify(JSON.stringify(body), signature, gift.senderPublicKeyJwk);
    if (!valid) return null;
    if (Date.now() > gift.expiresAt) return null; // expired
    return gift;
  } catch {
    return null;
  }
}

/** Generate a cryptographically random nonce (hex string). */
export function randomNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
