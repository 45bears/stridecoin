/**
 * useStrideCoin — main hook
 * Reads steps from HealthKit, location from GPS,
 * mints Feet on the rolling blockchain.
 */

import { useState, useEffect, useCallback } from "react";
import * as Location from "expo-location";
import {
  ChainState,
  GeoFence,
  loadState,
  saveState,
  mintFeet,
  getBalance,
  getEarnedToday,
  formatFeet,
  REGISTERED_DAILY_CAP,
  MAX_CHAIN_HEIGHT,
} from "../core/blockchain";
import { getStepReading, StepReading } from "../core/stepProviders";
import {
  CommunityConfig,
  createWalkProof,
  saveWalkProof,
  loadWalkProofs,
  computeInsiderStatus,
  InsiderStatus,
} from "../core/community";
import {
  isBiometricAvailable,
  activateWallet,
  isMintAuthorized,
  getRegistrationStatus,
} from "../core/biometricIdentity";

// Default geo-fence — change to your community's configuration
export const DEFAULT_FENCE: GeoFence = {
  name: "Demo City",
  centerLat: 35.6762,
  centerLng: 139.6503,
  radiusKm: 50, // 50km radius for demo — tighten for production
};

// Community configuration — set by node operator
// initiationDays: community-defined (recommended default: 1,000)
export const DEFAULT_COMMUNITY: CommunityConfig = {
  id:             "demo_community",
  name:           "Demo City",
  fence:          DEFAULT_FENCE,
  initiationDays: 1_000,
};

export function useStrideCoin() {
  const [state, setState] = useState<ChainState | null>(null);
  const [steps, setSteps] = useState(0);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [insideFence, setInsideFence] = useState(true);
  const [loading, setLoading] = useState(true);
  const [lastMint, setLastMint] = useState<string | null>(null);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [insiderStatus, setInsiderStatus] = useState<InsiderStatus | null>(null);

  // Load persisted chain state
  useEffect(() => {
    loadState().then((s) => {
      setState(s);
      setLoading(false);
    });
  }, []);

  // Request permissions
  useEffect(() => {
    (async () => {
      // Location
      const locPerm = await Location.requestForegroundPermissionsAsync();

      // Step providers (HealthKit / Huawei HMS / Google Fit / FitBit)
      // Each provider handles its own permission request via stepProviders.ts
      try {
        const { getBestProvider } = await import("../core/stepProviders");
        const provider = await getBestProvider();
        await provider.requestPermissions();
      } catch (_) {}

      setPermissionsGranted(locPerm.status === "granted");
    })();
  }, []);

  // Poll steps + location every 30 seconds
  useEffect(() => {
    if (!permissionsGranted) return;

    // Record WalkProof for Outsiders and update Insider status
    const recordWalkAndUpdateStatus = async (
      loc: { lat: number; lng: number }
    ) => {
      const currentState = await loadState();
      if (currentState.mintRevoked) return;

      // Record WalkProof (works for both Outsiders and Insiders)
      const proof = await createWalkProof(
        currentState.walletAddress,
        DEFAULT_COMMUNITY.id,
        loc.lat, loc.lng,
        DEFAULT_FENCE,
      );
      if (proof) await saveWalkProof(proof, DEFAULT_COMMUNITY.initiationDays);

      // Recompute Insider status
      const proofs = await loadWalkProofs(DEFAULT_COMMUNITY.id, DEFAULT_COMMUNITY.initiationDays);
      const status = computeInsiderStatus(proofs, DEFAULT_COMMUNITY);
      setInsiderStatus(status);

      // Promote to Insider if initiation just completed
      if (status.isInsider && !currentState.isInsider) {
        const newState = {
          ...currentState,
          isInsider:    true,
          insiderSince: status.since,
        };
        await saveState(newState);
        setState(newState);
      }
    };

    const fetchData = async () => {
      // Steps: use unified provider (HealthKit / Huawei HMS / Google Fit / FitBit)
      try {
        const reading: StepReading = await getStepReading();
        setSteps(reading.steps);
      } catch (_) {
        // All providers unavailable (simulator) — use mock
        setSteps((s) => Math.min(s + Math.floor(Math.random() * 50), 10000));
      }

      // Location
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const locData = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        setLocation(locData);
        await recordWalkAndUpdateStatus(locData);
      } catch (_) {}
    };

    fetchData();
    const interval = setInterval(fetchData, 30_000);
    return () => clearInterval(interval);
  }, [permissionsGranted]);

  // Update geo-fence status
  useEffect(() => {
    if (!location) return;
    const dist = Math.sqrt(
      (location.lat - DEFAULT_FENCE.centerLat) ** 2 +
      (location.lng - DEFAULT_FENCE.centerLng) ** 2
    );
    // Rough check — blockchain.ts does precise haversine
    setInsideFence(dist < DEFAULT_FENCE.radiusKm / 111);
  }, [location]);

  // Mint: called when user taps "Claim Feet"
  const claimFeet = useCallback(async () => {
    if (!state || !location) return;

    const result = await mintFeet(
      state,
      steps,
      location.lat,
      location.lng,
      DEFAULT_FENCE
    );

    if (result.error) {
      setLastMint(`✗ ${result.error}`);
      return;
    }

    setState(result.state);
    await saveState(result.state);
    setLastMint(`+${formatFeet(result.minted)} earned`);
  }, [state, steps, location]);

  const balance = state ? getBalance(state) : 0;
  const earnedToday = state ? getEarnedToday(state) : 0;
  const chainHeight = state ? state.chain.length : 0;
  const progressPct = (earnedToday / REGISTERED_DAILY_CAP) * 100;

  return {
    loading,
    steps,
    balance,
    earnedToday,
    progressPct,
    chainHeight,
    maxHeight: MAX_CHAIN_HEIGHT,
    insideFence,
    lastMint,
    walletAddress:  state?.walletAddress ?? "",
    isInsider:      state?.isInsider ?? false,
    insiderStatus,
    claimFeet,
    permissionsGranted,
  };
}
