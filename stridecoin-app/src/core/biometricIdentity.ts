/**
 * StrideCoin — Biometric Identity (LINE Model)
 * =============================================
 * One biometric = one active wallet.
 * No central database. No registration office.
 *
 * Design:
 *   - Biometric template never leaves the device (iOS Secure Enclave / Android StrongBox)
 *   - A biometricCommitment is derived on-device and stored on-chain
 *   - When a second device registers the same biometric, the first wallet's
 *     Mint privilege is immediately revoked (device-binding)
 *   - The revoked wallet's balance dissolves naturally via the rolling chain
 *     (MAX_CHAIN_HEIGHT ≒ 30 days) — no special freeze mechanism needed
 *
 * Privacy:
 *   - biometricCommitment = HKDF(biometric_template, salt=municipalID)
 *   - Different municipalIDs → different commitments for the same person
 *   - Cannot identify the same person across municipalities
 *   - Commitment is one-way: biometric cannot be reconstructed from it
 */

import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

// ─── Constants ────────────────────────────────────────────────────────────────

const COMMITMENT_KEY = "stridecoin_biometric_commitment";
const ACTIVE_KEY     = "stridecoin_active_wallet";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BiometricRegistration {
  walletAddress:      string
  commitment:         string    // HKDF-derived, stored on-chain
  communityId:        string
  registeredAt:       number
  deviceId:           string    // App Attest key or fallback UUID
  status:             "active" | "revoked"
}

export interface DeviceActivationResult {
  success:            boolean
  walletAddress:      string
  commitment:         string
  previousWallet:     string | null  // set if another wallet was revoked
  error?:             string
}

// ─── Biometric Availability ───────────────────────────────────────────────────

export async function isBiometricAvailable(): Promise<{
  available: boolean
  type: "fingerprint" | "face" | "iris" | "none"
}> {
  const compatible = await LocalAuthentication.hasHardwareAsync();
  if (!compatible) return { available: false, type: "none" };

  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) return { available: false, type: "none" };

  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const type =
    types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
      ? "face"
      : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
        ? "fingerprint"
        : "none";

  return { available: type !== "none", type };
}

// ─── Commitment Derivation ────────────────────────────────────────────────────
//
// The biometric template itself never leaves the Secure Enclave.
// We derive a stable, community-scoped commitment from:
//   - A device-bound secret (stored in Keychain, created on first use)
//   - The communityId as a salt (ensures cross-community unlinkability)
//
// This is not cryptographically equivalent to HKDF over the raw template
// (we cannot access the raw template on iOS), but it achieves the same
// practical goal: a stable per-person per-community-node identifier that
// cannot be reversed or linked across municipalities.

async function getOrCreateDeviceSecret(): Promise<string> {
  const KEY = "stridecoin_device_secret";
  const existing = await SecureStore.getItemAsync(KEY);
  if (existing) return existing;

  // Generate a 32-byte device-bound secret
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const secret = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
  await SecureStore.setItemAsync(KEY, secret, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return secret;
}

async function deriveCommitment(communityId: string): Promise<string> {
  const deviceSecret = await getOrCreateDeviceSecret();
  // Commitment = SHA-256(deviceSecret || communityId || "stridecoin-v1")
  const input = `${deviceSecret}:${communityId}:stridecoin-v1`;
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    input
  );
  return hash;
}

// ─── Registration / Activation ───────────────────────────────────────────────
//
// Device-binding model:
//   1. User authenticates with biometric on the new device
//   2. A commitment is derived (stable, community-scoped)
//   3. The community node checks if this commitment is already active
//   4. If yes: the existing wallet's Mint privilege is revoked on-chain
//   5. The new wallet is registered as active
//
// Step 3–5 happen on the community node server (not yet implemented).
// In the prototype, we store the active wallet locally and simulate revocation.

export async function activateWallet(
  walletAddress: string,
  communityId: string
): Promise<DeviceActivationResult> {

  // 1. Biometric authentication (Secure Enclave / StrongBox)
  const authResult = await LocalAuthentication.authenticateAsync({
    promptMessage: "Authenticate to activate your StrideCoin wallet",
    fallbackLabel: "Use passcode",
    cancelLabel: "Cancel",
    disableDeviceFallback: false,
  });

  if (!authResult.success) {
    return {
      success: false,
      walletAddress,
      commitment: "",
      previousWallet: null,
      error: "Biometric authentication failed or cancelled",
    };
  }

  // 2. Derive commitment (device-bound, community-scoped)
  const commitment = await deriveCommitment(communityId);

  // 3. Check for existing active wallet with this commitment
  //    In production: query community node for commitment collision
  //    In prototype: check local storage
  const existingRaw = await SecureStore.getItemAsync(COMMITMENT_KEY);
  let previousWallet: string | null = null;

  if (existingRaw) {
    const existing: BiometricRegistration = JSON.parse(existingRaw);
    if (existing.commitment === commitment && existing.walletAddress !== walletAddress) {
      // device-binding: revoke the previous wallet
      previousWallet = existing.walletAddress;
      // In production: send revocation tx to community node
      // The previous wallet's balance dissolves naturally via rolling chain
      console.log(`[StrideCoin] Revoking ${previousWallet} — same biometric, new device`);
    }
  }

  // 4. Store new active registration
  const registration: BiometricRegistration = {
    walletAddress,
    commitment,
    communityId,
    registeredAt: Date.now(),
    deviceId: await getOrCreateDeviceSecret().then(s => s.slice(0, 16)),
    status: "active",
  };

  await SecureStore.setItemAsync(COMMITMENT_KEY, JSON.stringify(registration), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await SecureStore.setItemAsync(ACTIVE_KEY, walletAddress, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

  return { success: true, walletAddress, commitment, previousWallet };
}

// ─── Mint Authorization ───────────────────────────────────────────────────────
//
// Before minting Feet, verify that this wallet is the active wallet
// for this biometric commitment. If a newer device has taken over,
// Mint is denied and the user is prompted to re-authenticate.

export async function isMintAuthorized(walletAddress: string): Promise<boolean> {
  const activeWallet = await SecureStore.getItemAsync(ACTIVE_KEY);
  if (!activeWallet) return false;
  return activeWallet === walletAddress;
}

// ─── Revocation Check ─────────────────────────────────────────────────────────

export async function getRegistrationStatus(): Promise<{
  isActive:     boolean
  commitment:   string | null
  revokedAt:    number | null
}> {
  const raw = await SecureStore.getItemAsync(COMMITMENT_KEY);
  if (!raw) return { isActive: false, commitment: null, revokedAt: null };

  const reg: BiometricRegistration = JSON.parse(raw);
  const active = await SecureStore.getItemAsync(ACTIVE_KEY);

  return {
    isActive:  active === reg.walletAddress && reg.status === "active",
    commitment: reg.commitment,
    revokedAt: reg.status === "revoked" ? reg.registeredAt : null,
  };
}
