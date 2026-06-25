/**
 * StrideCoin — Community Membership
 * ===================================
 * Insider/Outsider distinction and initiation protocol.
 *
 * Outsider (biometric-registered wallet):
 *   - Can hold a wallet
 *   - Can receive Welcome and all 4 gift types
 *   - Can send all 4 gift types (including Welcome)
 *   - Cannot Mint
 *
 * Insider (completed initiation):
 *   - All of the above
 *   - Can Mint Feet
 *   - Can send Welcome gifts
 *
 * Initiation:
 *   Walk inside the community's geo-fence for `initiationDays` consecutive days.
 *   "Consecutive" = at least 1 step recorded on each calendar day.
 *   If a day is missed, the count resets to zero (Day 1).
 *   The number of days is set by each community — the protocol does not fix it.
 *   A recommended default is 1,000 days (~3 years: "石の上にも三年").
 *
 * Walk record:
 *   Outsiders cannot Mint, so walking is recorded as a WalkProof transaction —
 *   a lightweight signed record of "I walked here today."
 *   WalkProofs are stored on-chain like any other transaction.
 *   Once the user becomes an Insider, future walking is recorded as Mint transactions.
 *
 * The "death valley":
 *   For the first `initiationDays` days of a community's existence,
 *   no one is an Insider. No Feet are minted. No Welcome gifts are sent.
 *   The community exists only as a record of walking.
 *   On the day the first person completes initiation, the community comes alive.
 *
 * Geographic binding:
 *   Each WalkProof records the GPS location of the walk.
 *   All WalkProofs must be inside the community's geo-fence.
 *   Walking in a different community does not count toward this community's initiation.
 *   A person may be an Insider in multiple communities by completing initiation in each.
 */

import { GeoFence, isInsideFence, haversineKm } from "./blockchain";
import { sign } from "./crypto";

// ─── Community Configuration ──────────────────────────────────────────────────

export interface CommunityConfig {
  id:              string;   // unique identifier for this community's node
  name:            string;
  fence:           GeoFence;
  initiationDays:  number;   // community-defined; recommended default: 1,000
}

// ─── Walk Proof ───────────────────────────────────────────────────────────────
//
// A WalkProof is a lightweight signed record:
// "On this date, I walked at this location, inside this community's fence."
//
// It is NOT a Mint transaction — no Feet are created.
// It is the Outsider's way of proving they are present and walking.

export interface WalkProof {
  type:          "WALK_PROOF";
  date:          string;       // YYYY-MM-DD (local date at walk time)
  walletAddress: string;
  communityId:   string;       // which community's fence was walked in
  latitude:      number;
  longitude:     number;
  hasWalked:     boolean;      // true = at least 1 step recorded this day
  timestamp:     number;
  nonce:         string;
  signature:     string;       // ECDSA P-256
}

export async function createWalkProof(
  walletAddress: string,
  communityId:   string,
  lat:           number,
  lng:           number,
  fence:         GeoFence,
): Promise<WalkProof | null> {
  if (!isInsideFence(fence, lat, lng)) return null;

  const date = new Date().toISOString().slice(0, 10);
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map(b => b.toString(16).padStart(2, "0")).join("");

  const body = JSON.stringify({
    type: "WALK_PROOF", date, walletAddress, communityId,
    latitude: lat, longitude: lng, hasWalked: true,
    timestamp: Date.now(), nonce,
  });

  const signature = await sign(body);

  return {
    type: "WALK_PROOF", date, walletAddress, communityId,
    latitude: lat, longitude: lng, hasWalked: true,
    timestamp: Date.now(), nonce, signature,
  };
}

// ─── Insider Status ───────────────────────────────────────────────────────────

export interface InsiderStatus {
  isInsider:       boolean;
  consecutiveDays: number;    // current streak
  initiationDays:  number;    // target (community-defined)
  remainingDays:   number;    // days until Insider
  since?:          string;    // date became Insider (YYYY-MM-DD)
}

/**
 * Compute Insider status from WalkProofs already filtered to the rolling window.
 *
 * loadWalkProofs() returns only proofs within the last initiationDays days.
 * This simplifies the logic to two phases:
 *
 * Phase 1 — scan for Insider achievement:
 *   Count consecutive streaks. Once streak >= initiationDays → isInsider.
 *   Within the rolling window, gap > initiationDays cannot occur
 *   (such proofs are pruned), so no mid-loop reversion check is needed.
 *   Displayed streak resets to 1 on any gap > 1, but isInsider stays.
 *
 * Phase 2 — check inactivity up to today:
 *   daysSinceLastWalk >= initiationDays → revert to Outsider.
 *   (Equivalent: 0 proofs remain in window → already caught above.)
 *
 * Symmetry:
 *   initiationDays consecutive days to enter.
 *   initiationDays days of absence to leave.
 *   What is not renewed, fades.
 */
export function computeInsiderStatus(
  walkProofs: WalkProof[],
  config:     CommunityConfig,
): InsiderStatus {
  const relevant    = walkProofs
    .filter(p => p.communityId === config.id && p.hasWalked)
    .map(p => p.date);
  const uniqueDates = [...new Set(relevant)].sort();
  const { initiationDays } = config;

  // No proofs in window → all aged out → Outsider
  if (uniqueDates.length === 0) {
    return { isInsider: false, consecutiveDays: 0, initiationDays, remainingDays: initiationDays };
  }

  const dayMs       = 1000 * 60 * 60 * 24;
  const diff = (a: string, b: string) =>
    Math.round((new Date(b).getTime() - new Date(a).getTime()) / dayMs);

  // ── Phase 1: scan ──────────────────────────────────────────────────────────
  let isInsider = false;
  let streak    = 0;
  let since: string | undefined;
  let prev: string | null = null;

  for (const d of uniqueDates) {
    const gap = prev === null ? null : diff(prev, d);

    if (!isInsider) {
      streak = gap === 1 ? streak + 1 : 1;
      if (streak >= initiationDays) {
        isInsider = true;
        since     = d;
        streak    = 0; // displayed streak restarts after Insider achieved
      }
    } else {
      // Insider: displayed streak resets on any gap > 1
      streak = gap === 1 ? streak + 1 : 1;
    }
    prev = d;
  }

  // ── Phase 2: inactivity up to today ────────────────────────────────────────
  const today         = new Date().toISOString().slice(0, 10);
  const daysSinceLast = diff(prev as string, today);

  if (isInsider) {
    if (daysSinceLast >= initiationDays) {
      isInsider = false;
      since     = undefined;
      streak    = 0;
    }
  } else {
    if (daysSinceLast >= 2) streak = 0; // streak must end today or yesterday
  }

  return {
    isInsider,
    consecutiveDays: streak,
    initiationDays,
    remainingDays:   isInsider ? 0 : Math.max(0, initiationDays - streak),
    since,
  };
}

// ─── Walk Proof Storage (rolling window) ─────────────────────────────────────
//
// WalkProofs are stored in a rolling window of initiationDays days.
// Proofs older than initiationDays days are pruned on each save.
//
// This mirrors the protocol's symmetry:
//   initiationDays consecutive days to become Insider.
//   initiationDays days of absence to revert to Outsider.
// After reverting, all WalkProofs age out of the window.
// What is not renewed, fades.

import AsyncStorage from "@react-native-async-storage/async-storage";

const WALK_PROOF_KEY = (communityId: string) =>
  `stridecoin_walkproofs_${communityId}`;

export async function saveWalkProof(
  proof: WalkProof,
  initiationDays: number,
): Promise<void> {
  const key = WALK_PROOF_KEY(proof.communityId);
  const raw = await AsyncStorage.getItem(key);
  const proofs: WalkProof[] = raw ? JSON.parse(raw) : [];

  // Deduplicate by date
  if (!proofs.some(p => p.date === proof.date)) proofs.push(proof);

  // Prune proofs older than initiationDays days
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - initiationDays);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  const pruned = proofs.filter(p => p.date >= cutoffStr);

  await AsyncStorage.setItem(key, JSON.stringify(pruned));
}

export async function loadWalkProofs(
  communityId: string,
  initiationDays: number,
): Promise<WalkProof[]> {
  try {
    const raw = await AsyncStorage.getItem(WALK_PROOF_KEY(communityId));
    if (!raw) return [];
    const proofs: WalkProof[] = JSON.parse(raw);
    // Return only proofs within the rolling window
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - initiationDays);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    return proofs.filter(p => p.date >= cutoffStr);
  } catch {
    return [];
  }
}
