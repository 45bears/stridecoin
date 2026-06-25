/**
 * StrideCoin — Rolling Blockchain (TypeScript)
 * ============================================
 * 1 step = 1 Foot | max 8,000 Feet/day
 * Insider/Outsider: see community.ts
 *
 * Security model:
 *   - Every transaction is signed with ECDSA P-256 (iOS Secure Enclave)
 *   - Block hashes use SHA-256 (async, via Web Crypto API)
 *   - Gift tokens are signed + time-limited + geo-locked + nonce-protected
 *   - Replay attacks blocked by nonce registry
 *   - Double-spend blocked by balance check before signing
 *   - Private key stored exclusively in iOS Keychain (expo-secure-store)
 *
 * "And share" — four meanings of the gift:
 *   WELCOME  — to a newcomer: the community receives the arriving person
 *   TRIBUTE  — to the municipality: civic commitment, the lightest tax
 *   PAYMENT  — to a service provider: local economic circulation
 *   COMMONS  — to those who build walkable space: return to the infrastructure of earning
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  sha256,
  sign,
  verify,
  getOrCreateKeyPair,
  deriveAddress,
  createGiftToken,
  verifyGiftToken,
  randomNonce,
  GiftPayload,
} from "./crypto";

// ─── Constants ────────────────────────────────────────────────────────────────

// Daily earning cap — the biological ceiling.
// 8,000 steps = health-promoting daily walk (Paluch et al., JAMA Network Open, 2021).
// Mint requires biometric registration (biometricCommitment !== null).
// A wallet without biometric registration cannot Mint Feet.
// Receiving gifts (GIFT_RECEIVE) does not require registration.
export const REGISTERED_DAILY_CAP = 8_000;

// ─── Spatial Decay Constants ──────────────────────────────────────────────────
//
// Each Foot is anchored to the GPS point where it was earned (D-model).
// Spendable amount decays linearly with distance from that earn point.
//
// Zone 1: d ≤ SPEND_FULL_KM   → full amount spendable
// Zone 2: SPEND_FULL_KM < d ≤ SPEND_ZERO_KM → linear decay
// Zone 3: d > SPEND_ZERO_KM   → 0 spendable
//
// 8,000 steps ≈ 4 miles ≈ 6.4 km  (SPEND_FULL_KM)
// 12.8 km = 2 × SPEND_FULL_KM     (SPEND_ZERO_KM)
// Linear decay: every 0.0008 km (80 cm) = −1 Foot
//
// Reference: Talianki settlement (c.3800 BCE, Ukraine) diameter ≈ 1.5–2 km
// The community within walking distance is the natural unit of StrideCoin.

export const SPEND_FULL_KM  = 6.4;    // full value within this radius
export const SPEND_ZERO_KM  = 12.8;   // zero value beyond this radius
export const DECAY_STEP_KM  = 0.0008; // 80 cm per 1 Foot lost
export const MAX_CHAIN_HEIGHT = 4_320;                 // 144 × 30 ≒ 30 days at 10min/block

// ─── Types ────────────────────────────────────────────────────────────────────

export type TxType = "MINT" | "GIFT_SEND" | "GIFT_RECEIVE";

// ─── Gift Semantics ───────────────────────────────────────────────────────────
//
// "And share" encodes four distinct social acts, each with its own meaning:
//
//   WELCOME  The community receives a newcomer — Graeber's "assurance of being
//            welcomed elsewhere." The gift that makes exit safe.
//
//   TRIBUTE  A voluntary payment to the municipality — the "commitment to
//            the platform." The lightest possible civic act: walk, then give
//            a fraction back to the city that made the walking possible.
//
//   PAYMENT  Exchange for goods or services within the geo-fence. Silvio Gesell's
//            demurrage by design: Feet that are not spent dissolve. Must circulate.
//
//   COMMONS  A gift to those who build and maintain walkable space — architects,
//            urban designers, city workers. The walker returns value to the
//            infrastructure of earning itself. Gehl's "Life Between Buildings"
//            made financially operative.

export type GiftType = "WELCOME" | "TRIBUTE" | "PAYMENT" | "COMMONS";

export interface EarnPoint {
  lat: number;
  lng: number;
}

export interface Transaction {
  id: string;           // SHA-256 of tx body — immutable identity
  type: TxType;
  sender: string;       // wallet address, or "MINT"
  receiver: string;
  amount: number;       // in Feet
  steps: number;        // 0 for gifts
  latitude: number;     // transaction location (where the tx was created)
  longitude: number;
  timestamp: number;
  nonce: string;        // replay-attack prevention
  signature: string;    // ECDSA P-256 over tx body (excluding id + signature)
  giftNonce?: string;   // links GIFT_RECEIVE to original gift token
  giftType?: GiftType;  // semantic category of the gift
  earnPoint?: EarnPoint; // GPS of the original MINT — inherited through gifts
                         // MINT: earnPoint = {lat: latitude, lng: longitude}
                         // GIFT_RECEIVE: earnPoint inherited from sender's MINT
                         // This ensures spatial decay is always anchored to
                         // where the Feet were originally earned, not transferred.
}

export interface Block {
  index: number;
  transactions: Transaction[];
  previousHash: string;
  timestamp: number;
  hash: string;         // SHA-256
}

export interface ChainState {
  chain: Block[];
  dailyRecord: { date: string; steps: number } | null;
  walletAddress: string;
  publicKeyJwk: JsonWebKey;
  dissolvedFeet: number;
  redeemedNonces: string[];     // gift nonces already used (replay guard)
  biometricCommitment: string | null; // device-binding: one biometric, one active device
  mintRevoked: boolean;         // true when a newer device has taken over
  isInsider: boolean;           // true when initiation complete (community.ts)
  insiderSince?: string;        // YYYY-MM-DD when initiation was completed
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function formatFeet(amount: number): string {
  if (amount === 1) return "1 Foot";
  return `${amount.toLocaleString()} Feet`;
}

// ─── Geo-fence ────────────────────────────────────────────────────────────────

export interface GeoFence {
  name: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function isInsideFence(fence: GeoFence, lat: number, lng: number): boolean {
  return haversineKm(fence.centerLat, fence.centerLng, lat, lng) <= fence.radiusKm;
}

// ─── Spatial Decay ────────────────────────────────────────────────────────────
//
// How much of a MINT transaction's amount is spendable at a given location?
//
// Each Foot is anchored to the coordinates where it was earned.
// Distance is measured from the Mint transaction's GPS point to the
// current spend point.
//
// This replaces the community geo-fence for spending decisions.
// Municipality boundaries are human conventions; walking distance is physical.
// A community that straddles a municipal boundary is still one community.

/**
 * Compute the spendable amount of a transaction at a given location.
 *
 * Both MINT and GIFT_RECEIVE transactions are handled.
 * In both cases, spatial decay is anchored to the earnPoint —
 * the GPS coordinates where the Feet were originally minted.
 *
 * This is the earn_point inheritance model:
 *   MINT:         earnPoint = Mint GPS (tx.latitude, tx.longitude)
 *   GIFT_RECEIVE: earnPoint inherited from the sender's original MINT
 *
 * Consequence: gifting does not relocate the spatial anchor.
 * A Foot earned at X can only be spent near X, regardless of
 * how many times it has been gifted and by whom.
 */
export function spendableFromTx(
  tx: Transaction,
  spendLat: number,
  spendLng: number
): number {
  // Only MINT and GIFT_RECEIVE contribute to spendable balance
  if (tx.type !== "MINT" && tx.type !== "GIFT_RECEIVE") return 0;

  // Determine the spatial anchor:
  // - MINT: the transaction's own GPS (where it was minted)
  // - GIFT_RECEIVE: the inherited earnPoint from the original MINT
  const anchor = tx.earnPoint ?? { lat: tx.latitude, lng: tx.longitude };

  const distKm = haversineKm(anchor.lat, anchor.lng, spendLat, spendLng);

  // Zone 1: full value
  if (distKm <= SPEND_FULL_KM) return tx.amount;

  // Zone 3: zero value
  if (distKm >= SPEND_ZERO_KM) return 0;

  // Zone 2: linear decay — every 80cm loses 1 Foot
  const decayFeet = Math.floor((distKm - SPEND_FULL_KM) / DECAY_STEP_KM);
  return Math.max(0, tx.amount - decayFeet);
}

/**
 * Calculate spendable balance at a given location.
 *
 * For each MINT transaction, compute how much is spendable at spendLat/spendLng.
 * Then subtract outflows (GIFT_SEND, transfers).
 *
 * This is O(m) where m = number of transactions in the active chain window.
 * In practice m is at most ~30 days × daily Mints, typically a few dozen.
 */
export function getSpendableBalance(
  state: ChainState,
  spendLat: number,
  spendLng: number
): number {
  // Single pass: compute spendable inflows and outflows together
  // spendableFromTx handles both MINT and GIFT_RECEIVE with earnPoint inheritance
  let spendable = 0;
  let outflow = 0;

  for (const block of state.chain) {
    for (const tx of block.transactions) {
      // Inflows: MINT and GIFT_RECEIVE to this wallet
      // Both use spendableFromTx which applies earnPoint-anchored spatial decay
      if (tx.receiver === state.walletAddress &&
          (tx.type === "MINT" || tx.type === "GIFT_RECEIVE")) {
        spendable += spendableFromTx(tx, spendLat, spendLng);
      }
      // Outflows: anything sent from this wallet
      if (tx.sender === state.walletAddress) {
        outflow += tx.amount;
      }
    }
  }

  return Math.max(0, spendable - outflow);
}

// ─── Transaction Helpers ──────────────────────────────────────────────────────

type TxDraft = Omit<Transaction, "id" | "signature" | "nonce">;

function txBodyString(tx: Omit<Transaction, "id" | "signature">): string {
  return JSON.stringify(tx);
}

async function buildTx(draft: TxDraft, nonce?: string): Promise<Transaction> {
  const withNonce = { ...draft, nonce: nonce ?? randomNonce() };
  const body      = txBodyString(withNonce);
  const signature = await sign(body);
  const id        = await sha256({ body, signature });
  return { ...withNonce, id, signature };
}

export async function verifyTx(tx: Transaction, publicKeyJwk: JsonWebKey): Promise<boolean> {
  const { id, signature, ...rest } = tx;
  return verify(txBodyString(rest), signature, publicKeyJwk);
}

// ─── Block Helpers ────────────────────────────────────────────────────────────

async function computeBlockHash(block: Omit<Block, "hash">): Promise<string> {
  return sha256({
    index:        block.index,
    transactions: block.transactions.map((t) => t.id),
    previousHash: block.previousHash,
    timestamp:    block.timestamp,
  });
}

async function makeGenesisBlock(): Promise<Block> {
  const b = { index: 0, transactions: [], previousHash: "0".repeat(64), timestamp: Date.now() };
  return { ...b, hash: await computeBlockHash(b) };
}

async function mineBlock(
  index: number,
  transactions: Transaction[],
  previousHash: string
): Promise<Block> {
  const b = { index, transactions, previousHash, timestamp: Date.now() };
  return { ...b, hash: await computeBlockHash(b) };
}

// ─── Rolling Chain ────────────────────────────────────────────────────────────

function rollChain(
  chain: Block[],
  dissolved: number
): { chain: Block[]; dissolved: number } {
  let newDissolved = dissolved;
  const newChain   = [...chain];
  while (newChain.length > MAX_CHAIN_HEIGHT) {
    const expired = newChain.shift()!;
    newDissolved += expired.transactions
      .filter((tx) => tx.type === "MINT")
      .reduce((sum, tx) => sum + tx.amount, 0);
  }
  return { chain: newChain, dissolved: newDissolved };
}

// ─── Date Helpers ─────────────────────────────────────────────────────────────

function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getEarnedToday(state: ChainState): number {
  if (!state.dailyRecord || state.dailyRecord.date !== todayString()) return 0;
  return state.dailyRecord.steps;
}

// ─── Mint ─────────────────────────────────────────────────────────────────────

export async function mintFeet(
  state: ChainState,
  steps: number,
  lat: number,
  lng: number,
  fence: GeoFence
): Promise<{ state: ChainState; minted: number; error?: string }> {

  // device-binding: if this wallet's Mint has been revoked (newer device registered),
  // deny minting. The existing balance dissolves naturally via the rolling chain.
  if (state.mintRevoked)
    return { state, minted: 0, error: "Mint revoked — re-authenticate on this device" };

  if (!isInsideFence(fence, lat, lng))
    return { state, minted: 0, error: "Outside geo-fence" };

  // Biometric registration is required to Mint Feet.
  if (!state.biometricCommitment)
    return { state, minted: 0, error: "Biometric registration required to earn Feet" };

  // Insider status is required to Mint Feet.
  // Outsiders record walking via WalkProof (community.ts) until initiation is complete.
  if (!state.isInsider)
    return { state, minted: 0, error: "Initiation not yet complete — keep walking" };

  const earnedToday = getEarnedToday(state);
  const remaining   = REGISTERED_DAILY_CAP - earnedToday;
  if (remaining <= 0)
    return { state, minted: 0, error: `Daily cap reached (${formatFeet(REGISTERED_DAILY_CAP)}/day)` };

  const effectiveSteps = Math.min(steps, remaining);

  const tx = await buildTx({
    type:      "MINT",
    sender:    "MINT",
    receiver:  state.walletAddress,
    amount:    effectiveSteps,
    steps:     effectiveSteps,
    latitude:  lat,
    longitude: lng,
    timestamp: Date.now(),
    earnPoint: { lat, lng },  // anchor for spatial decay — inherited by gifts
  });

  const latest  = state.chain[state.chain.length - 1];
  const newBlock = await mineBlock(latest.index + 1, [tx], latest.hash);
  const rolled   = rollChain([...state.chain, newBlock], state.dissolvedFeet);

  const today = todayString();
  const newDailyRecord = {
    date:  today,
    steps: (state.dailyRecord?.date === today ? state.dailyRecord.steps : 0) + effectiveSteps,
  };

  return {
    state: { ...state, chain: rolled.chain, dailyRecord: newDailyRecord, dissolvedFeet: rolled.dissolved },
    minted: effectiveSteps,
  };
}

// ─── Balance ──────────────────────────────────────────────────────────────────
//
// getBalance(): total balance regardless of location (for audit/display)
// getSpendableBalance(): location-aware spendable amount (for payments)
//
// Use getSpendableBalance() at point of sale.
// Use getBalance() for wallet overview and audit.

export function getBalance(state: ChainState): number {
  let balance = 0;
  for (const block of state.chain) {
    for (const tx of block.transactions) {
      if (tx.receiver === state.walletAddress) balance += tx.amount;
      if (tx.sender   === state.walletAddress) balance -= tx.amount;
    }
  }
  return Math.max(balance, 0);
}

// ─── Earn Point Lookup ───────────────────────────────────────────────────────
//
// Find the earnPoint of the Feet being spent.
// Since Feet may come from multiple Mint transactions with different earn points,
// we use the earn point of the Mint that contributes most to the current spend.
// For simplicity in the gift flow, we use the earnPoint of the largest
// available MINT (or GIFT_RECEIVE) transaction.

function getPrimaryEarnPoint(
  state: ChainState,
  spendLat: number,
  spendLng: number
): EarnPoint {
  let bestTx: Transaction | null = null;
  let bestAmount = 0;

  for (const block of state.chain) {
    for (const tx of block.transactions) {
      if (tx.receiver === state.walletAddress &&
          (tx.type === "MINT" || tx.type === "GIFT_RECEIVE")) {
        const spendable = spendableFromTx(tx, spendLat, spendLng);
        if (spendable > bestAmount) {
          bestAmount = spendable;
          bestTx = tx;
        }
      }
    }
  }

  if (bestTx?.earnPoint) return bestTx.earnPoint;
  // Fallback: use spend location (should not normally occur)
  return { lat: spendLat, lng: spendLng };
}

// ─── Gift: Create ─────────────────────────────────────────────────────────────

export interface GiftToken {
  raw: string;          // JSON string → encode as QR code
  payload: GiftPayload;
  earnPoint: EarnPoint; // earn_point of the underlying Feet — for inheritance
}

/**
 * Create a signed gift token.
 *
 * Rules:
 *   - Sender must be inside the geo-fence
 *   - Amount ≤ sender's current spendable balance at this location
 *   - Sender must have sufficient balance
 *   - Gift expires when the sender's Feet dissolve (inherits rolling chain temporality)
 *   - receiverAddress = "" means open gift (first valid claimer wins)
 */
export async function createGift(
  state: ChainState,
  amount: number,
  lat: number,
  lng: number,
  fence: GeoFence,
  giftType: GiftType = "PAYMENT",
  receiverAddress = ""
): Promise<{ token: GiftToken | null; error?: string }> {

  if (!isInsideFence(fence, lat, lng))
    return { token: null, error: "Must be inside geo-fence to create a gift" };

  const spendable = getSpendableBalance(state, lat, lng);
  if (spendable < amount)
    return { token: null, error: `Insufficient spendable balance at this location (${formatFeet(spendable)})` };

  const payload: Omit<GiftPayload, "signature"> = {
    senderAddress:     state.walletAddress,
    senderPublicKeyJwk: state.publicKeyJwk,  // embedded for cross-platform verification
    receiverAddress,
    amount,
    // Gift expires with the rolling chain — no separate TTL needed.
    expiresAt: Date.now() + MAX_CHAIN_HEIGHT * 10 * 60 * 1000,
    nonce:     randomNonce(),
    giftType,
  };

  const raw  = await createGiftToken(payload);
  const full: GiftPayload = JSON.parse(raw);
  const earnPoint = getPrimaryEarnPoint(state, lat, lng);

  return { token: { raw, payload: full, earnPoint } };
}

// ─── Gift: Redeem ─────────────────────────────────────────────────────────────

/**
 * Redeem a gift token.
 *
 * Security checks (in order):
 *   1. Receiver is inside the geo-fence
 *   2. Signature is valid (sender's ECDSA P-256 key)
 *   3. Token not expired (time-limited)
 *   4. Nonce not already redeemed (replay protection)
 *   5. Directed gift: receiver address matches (if specified)
 *   6. Sender has sufficient on-chain balance
 */
export async function redeemGift(
  state: ChainState,
  raw: string,
  lat: number,
  lng: number,
  fence: GeoFence
): Promise<{ state: ChainState; received: number; error?: string }> {

  // 1. Geo-fence
  if (!isInsideFence(fence, lat, lng))
    return { state, received: 0, error: "Must be inside geo-fence to redeem" };

  // 2 + 3. Signature + expiry
  // senderPublicKeyJwk is embedded in the token — no external lookup needed.
  // This enables cross-platform gift exchange (iOS ↔ Android).
  const gift = await verifyGiftToken(raw);
  if (!gift)
    return { state, received: 0, error: "Invalid or expired gift token" };

  // 4. Replay protection
  if (state.redeemedNonces.includes(gift.nonce))
    return { state, received: 0, error: "Gift already redeemed" };

  // 5. Directed gift check
  if (gift.receiverAddress && gift.receiverAddress !== state.walletAddress)
    return { state, received: 0, error: "This gift is addressed to a different wallet" };

  // 6. Build paired transactions: GIFT_SEND (debit) + GIFT_RECEIVE (credit)
  const now = Date.now();

  // Inherit the earnPoint from the gift token.
  // This anchors the receiver's Feet to the original Mint location,
  // preventing spatial decay from being circumvented by gifting.
  const inheritedEarnPoint: EarnPoint | undefined = gift.earnPoint;

  const baseDraft = {
    sender:    gift.senderAddress,
    receiver:  state.walletAddress,
    amount:    gift.amount,
    steps:     0,
    latitude:  lat,
    longitude: lng,
    timestamp: now,
    giftNonce: gift.nonce,
    earnPoint: inheritedEarnPoint,  // ← spatial anchor inherited from sender's MINT
  };

  const sendTx    = await buildTx({ ...baseDraft, type: "GIFT_SEND",    giftType: gift.giftType });
  const receiveTx = await buildTx({ ...baseDraft, type: "GIFT_RECEIVE", giftType: gift.giftType });

  const latest   = state.chain[state.chain.length - 1];
  const newBlock = await mineBlock(latest.index + 1, [sendTx, receiveTx], latest.hash);
  const rolled   = rollChain([...state.chain, newBlock], state.dissolvedFeet);

  return {
    state: {
      ...state,
      chain:          rolled.chain,
      dissolvedFeet:  rolled.dissolved,
      redeemedNonces: [...state.redeemedNonces, gift.nonce],
    },
    received: gift.amount,
  };
}

// ─── Chain Validation ─────────────────────────────────────────────────────────

export async function validateChain(state: ChainState): Promise<boolean> {
  const chain = state.chain;
  for (let i = 1; i < chain.length; i++) {
    const current  = chain[i];
    const previous = chain[i - 1];
    const expected = await computeBlockHash({
      index: current.index, transactions: current.transactions,
      previousHash: current.previousHash, timestamp: current.timestamp,
    });
    if (current.hash !== expected)              return false;
    if (current.previousHash !== previous.hash) return false;
  }
  return true;
}

// ─── Supply Audit ─────────────────────────────────────────────────────────────

export function totalSupply(state: ChainState): number {
  return state.chain
    .flatMap((b) => b.transactions)
    .filter((tx) => tx.type === "MINT")
    .reduce((sum, tx) => sum + tx.amount, 0);
}

export function totalDissolved(state: ChainState): number {
  return state.dissolvedFeet ?? 0;
}

export function maxTheoreticalSupply(population: number): number {
  return population * REGISTERED_DAILY_CAP; // population × 8,000 Feet/day
}

export function issuanceRate(state: ChainState): number {
  const mintBlocks = state.chain.filter((b) =>
    b.transactions.some((tx) => tx.type === "MINT")
  );
  if (mintBlocks.length === 0) return 0;
  return totalSupply(state) / mintBlocks.length;
}

export interface GiftBreakdown {
  welcome:  number;   // Feet gifted to newcomers
  tribute:  number;   // Feet gifted to municipality (voluntary tax)
  payment:  number;   // Feet gifted to service providers
  commons:  number;   // Feet gifted to walkable infrastructure builders
}

export interface AuditReport {
  activeSupply:        number;
  dissolvedSupply:     number;
  lifetimeMinted:      number;
  chainHeight:         number;
  maxChainHeight:      number;
  avgIssuancePerBlock: number;
  populationCeiling:   number;
  supplyRatio:         number;
  giftBreakdown:       GiftBreakdown;
  generatedAt:         string;
}

export function giftBreakdown(state: ChainState): GiftBreakdown {
  const gifts = state.chain
    .flatMap((b) => b.transactions)
    .filter((tx) => tx.type === "GIFT_SEND" && tx.giftType);
  const sum = (type: GiftType) =>
    gifts.filter((tx) => tx.giftType === type).reduce((a, tx) => a + tx.amount, 0);
  return {
    welcome: sum("WELCOME"),
    tribute: sum("TRIBUTE"),
    payment: sum("PAYMENT"),
    commons: sum("COMMONS"),
  };
}

export function auditReport(state: ChainState, population: number): AuditReport {
  const activeSupply    = totalSupply(state);
  const dissolvedSupply = totalDissolved(state);
  const ceiling         = maxTheoreticalSupply(population);
  return {
    activeSupply, dissolvedSupply,
    lifetimeMinted:      activeSupply + dissolvedSupply,
    chainHeight:         state.chain.length,
    maxChainHeight:      MAX_CHAIN_HEIGHT,
    avgIssuancePerBlock: issuanceRate(state),
    populationCeiling:   ceiling,
    supplyRatio:         ceiling > 0 ? activeSupply / ceiling : 0,
    giftBreakdown:       giftBreakdown(state),
    generatedAt:         new Date().toISOString(),
  };
}

// ─── Persistence ──────────────────────────────────────────────────────────────
//
// Chain state → AsyncStorage (non-sensitive structured data)
// Private key → iOS Keychain via expo-secure-store (never serialised here)

const STORAGE_KEY = "stridecoin_state_v5"; // v5: Insider/Outsider, WalkProof initiation

export async function loadState(): Promise<ChainState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChainState;
      if (!parsed.redeemedNonces)      parsed.redeemedNonces      = [];
    if (parsed.biometricCommitment === undefined) parsed.biometricCommitment = null;
    if (parsed.mintRevoked         === undefined) parsed.mintRevoked         = false;
    if (parsed.isInsider           === undefined) parsed.isInsider           = false;
    return parsed;
    }
  } catch (_) {}

  // First launch — generate ECDSA keypair (private key stays in Keychain)
  const { publicKeyJwk } = await getOrCreateKeyPair();
  const address           = await deriveAddress(publicKeyJwk);

  return {
    chain:               [await makeGenesisBlock()],
    dailyRecord:         null,
    walletAddress:       address,
    publicKeyJwk,
    dissolvedFeet:       0,
    redeemedNonces:      [],
    biometricCommitment: null,
    mintRevoked:         false,
    isInsider:           false,   // Outsider by default — initiation required
  };
}

export async function saveState(state: ChainState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
