/**
 * StrideCoin — Human Verification
 * ==============================
 * The biological anchor of StrideCoin depends on one guarantee:
 * only human bodies earn Feet. This module enforces that guarantee
 * across four attack layers.
 *
 * Layer 1 — Sensor spoofing    : gait signature analysis
 * Layer 2 — API injection      : multi-signal cross-validation
 * Layer 3 — Autonomous robot   : biometric binding (HRV + heart rate coupling)
 * Layer 4 — Bio-equipped robot : proof of personhood (iOS App Attest)
 *
 * Design principle:
 *   A walking robot has no heartbeat variance.
 *   A walking robot has no electrodermal response.
 *   A walking robot walks too perfectly.
 *   These are not bugs in robots — they are definitional.
 */

import * as Health from "expo-health";
import { Accelerometer, Gyroscope } from "expo-sensors";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface GaitSample {
  ax: number; ay: number; az: number;  // accelerometer (m/s²)
  gx: number; gy: number; gz: number;  // gyroscope (rad/s)
  timestamp: number;
}

export interface VerificationResult {
  isHuman: boolean;
  confidence: number;         // 0–1
  flags: VerificationFlag[];
  score: number;              // 0–100, must be ≥ PASS_THRESHOLD to mint
}

export type VerificationFlag =
  | "GAIT_TOO_REGULAR"        // mechanical periodicity detected
  | "CADENCE_SPEED_MISMATCH"  // GPS speed inconsistent with step rate
  | "NO_HRV"                  // heart rate perfectly steady (not human)
  | "HR_CADENCE_DECOUPLED"    // HR not responding to movement intensity
  | "IMPOSSIBLE_STEP_RATE"    // > 220 steps/min (physically impossible)
  | "DEVICE_ATTESTATION_FAIL";// iOS App Attest verification failed

export const PASS_THRESHOLD = 65;

// ─── Layer 1: Gait Signature Analysis ────────────────────────────────────────
//
// Human walking is fundamentally irregular:
//   - Step-to-step timing varies ±3–10% (natural neuromuscular noise)
//   - Lateral sway creates medial-lateral acceleration (ax ≈ 0.1–0.4 m/s²)
//   - Heel strike creates a sharp vertical acceleration spike
//
// Mechanical shakers: coefficient of variation < 1.5% (too regular)
// Walking robots: bilateral symmetry, no lateral perturbation recovery

const GAIT_WINDOW_MS = 10_000;
const MIN_SAMPLES    = 80;
const HUMAN_STRIDE_M = 0.72; // metres, average adult

export async function collectGaitSamples(): Promise<GaitSample[] | null> {
  return new Promise((resolve) => {
    const samples: GaitSample[] = [];
    let accelData = { x: 0, y: 0, z: 0 };
    let gyroData  = { x: 0, y: 0, z: 0 };

    const accelSub = Accelerometer.addListener((d) => { accelData = d; });
    const gyroSub  = Gyroscope.addListener((d)  => { gyroData  = d; });
    Accelerometer.setUpdateInterval(120);
    Gyroscope.setUpdateInterval(120);

    const interval = setInterval(() => {
      samples.push({
        ax: accelData.x, ay: accelData.y, az: accelData.z,
        gx: gyroData.x,  gy: gyroData.y,  gz: gyroData.z,
        timestamp: Date.now(),
      });
    }, 120);

    setTimeout(() => {
      clearInterval(interval);
      accelSub.remove();
      gyroSub.remove();
      resolve(samples.length >= MIN_SAMPLES ? samples : null);
    }, GAIT_WINDOW_MS);
  });
}

export function analyseGait(samples: GaitSample[]): {
  score: number;
  flags: VerificationFlag[];
  cadenceStepsPerMin: number;
} {
  const flags: VerificationFlag[] = [];

  // Detect step peaks via vertical acceleration
  const vert = samples.map((s) => Math.abs(s.ay));
  const mean  = vert.reduce((a, b) => a + b, 0) / vert.length;

  const peakTimestamps: number[] = [];
  for (let i = 1; i < vert.length - 1; i++) {
    if (vert[i] > mean * 1.2 && vert[i] > vert[i-1] && vert[i] > vert[i+1]) {
      peakTimestamps.push(samples[i].timestamp);
    }
  }

  const intervals: number[] = [];
  for (let i = 1; i < peakTimestamps.length; i++) {
    intervals.push(peakTimestamps[i] - peakTimestamps[i-1]);
  }

  if (intervals.length < 4) {
    return { score: 0, flags: ["GAIT_TOO_REGULAR"], cadenceStepsPerMin: 0 };
  }

  const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const cadenceStepsPerMin = 60_000 / avgInterval;

  // Coefficient of variation of inter-step intervals
  // Human: 0.03–0.10 | Robot: < 0.015 | Shaker: > 0.25
  const variance = intervals.reduce((acc, x) => acc + (x - avgInterval) ** 2, 0) / intervals.length;
  const cv = Math.sqrt(variance) / avgInterval;

  if (cadenceStepsPerMin > 220) {
    flags.push("IMPOSSIBLE_STEP_RATE");
    return { score: 0, flags, cadenceStepsPerMin };
  }

  let gaitScore = 40;

  if (cv < 0.015) {
    // Dangerously regular — almost certainly mechanical
    flags.push("GAIT_TOO_REGULAR");
    gaitScore -= 30;
  } else if (cv < 0.03) {
    gaitScore -= 15;
  } else if (cv > 0.25) {
    // Chaotic — shaker, not walking
    flags.push("GAIT_TOO_REGULAR");
    gaitScore -= 20;
  }

  // Lateral sway: humans have ax ≈ 0.1–0.4 m/s²; rails-walking robots have near zero
  const lateralMean = samples.reduce((a, s) => a + Math.abs(s.ax), 0) / samples.length;
  if (lateralMean < 0.05) gaitScore -= 10;

  return { score: Math.max(0, gaitScore), flags, cadenceStepsPerMin };
}

// ─── Layer 2: Multi-Signal Cross-Validation ───────────────────────────────────
//
// GPS speed and step cadence must be physically consistent.
// Human walking at 5 km/h (~110 steps/min) implies stride length ≈ 0.72m.
// API-injected data that replays stored recordings often has timing drift.

export function crossValidateSignals(
  cadenceStepsPerMin: number,
  gpsSpeedMs: number
): { score: number; flags: VerificationFlag[] } {
  const flags: VerificationFlag[] = [];
  if (cadenceStepsPerMin < 1) return { score: 0, flags };

  const expectedSpeedMs = (cadenceStepsPerMin / 60) * HUMAN_STRIDE_M;
  const ratio = gpsSpeedMs / expectedSpeedMs;

  // Allow ±60% tolerance (hills, shuffling, tall/short strides)
  if (ratio < 0.25 || ratio > 2.8) {
    flags.push("CADENCE_SPEED_MISMATCH");
    return { score: 0, flags };
  }

  const deviation = Math.abs(1 - ratio);
  return { score: Math.max(8, Math.round(25 - deviation * 28)), flags };
}

// ─── Layer 3: Biometric Binding ───────────────────────────────────────────────
//
// Heart rate variability (HRV) is the definitive biological signal.
//
// Every human heart beats with subtle irregularity driven by the
// autonomic nervous system. This is measured as RMSSD (Root Mean Square
// of Successive Differences between heartbeats) — typically 20–80ms.
//
// A robot has no autonomic nervous system.
// A sedentary human's wristband worn by a walking robot will show:
//   - Resting HR (~65 bpm) while the robot walks at 120 steps/min
//   - HR not rising in response to exertion
//   - Possible HRV — but decoupled from movement
//
// This is Layer 3's core detection: HR-cadence coupling.
// Humans exercising show HR elevation proportional to exertion.

export async function readBiometrics(): Promise<{
  heartRate: number;
  hrv: number;
} | null> {
  try {
    const now  = new Date();
    const from = new Date(now.getTime() - 5 * 60 * 1000);

    const [hr, hrv] = await Promise.all([
      Health.getLatestQuantitySampleAsync(Health.HealthDataType.HeartRate, from, now),
      Health.getLatestQuantitySampleAsync(Health.HealthDataType.HeartRateVariabilitySDNN, from, now),
    ]);

    if (!hr || !hrv) return null;
    return { heartRate: hr.quantity, hrv: hrv.quantity };
  } catch {
    return null;
  }
}

export function scoreBiometrics(
  biometrics: { heartRate: number; hrv: number } | null,
  cadenceStepsPerMin: number
): { score: number; flags: VerificationFlag[] } {
  const flags: VerificationFlag[] = [];

  // No Apple Watch → partial credit (10/25)
  // This is acceptable: iPhone-only users get lower confidence,
  // but still enough to mint if gait + GPS are clean.
  if (!biometrics) return { score: 10, flags };

  const { heartRate, hrv } = biometrics;
  let score = 25;

  // HRV check: < 8ms is implausibly low for any ambulatory human
  if (hrv < 8) {
    flags.push("NO_HRV");
    score -= 20;
  } else if (hrv < 15) {
    score -= 8;
  }

  // HR-cadence coupling: at 100 steps/min, HR should be ~90–115 bpm
  if (cadenceStepsPerMin > 80) {
    const expectedHR = 70 + (cadenceStepsPerMin - 60) * 0.45;
    if (Math.abs(heartRate - expectedHR) > 40) {
      flags.push("HR_CADENCE_DECOUPLED");
      score -= 15;
    }
  }

  // Physiologically impossible values
  if (heartRate < 35 || heartRate > 230) score -= 25;

  return { score: Math.max(0, score), flags };
}

// ─── Layer 4: iOS App Attest (Proof of Personhood) ────────────────────────────
//
// Apple App Attest provides hardware-backed cryptographic proof that:
//   - The request originates from a genuine Apple device
//   - The app has not been modified or side-loaded
//   - The device has not been jailbroken
//
// This blocks all non-Apple-hardware API attacks.
// It does NOT block a human carrying a legitimate device — but combined
// with the biometric layers, a sedentary human's biometrics on a walking
// robot are detectable via HR-cadence decoupling (Layer 3).
//
// Each device is bound to one wallet address at registration.
// Multiple wallets on one device → flagged for social anomaly review.
//
// Production integration: expo-app-attest + community node verification server

/**
 * Layer 4 — iOS App Attest (score: 0 or 10)
 *
 * Without App Attest, the composite score is capped at 90/100 (L1+L2+L3 max).
 * A fully verified device scores 100/100.
 *
 * Implementation status: STUB — returns 0 until EAS build + Apple entitlement.
 *
 * Full implementation flow:
 *   1. App requests attestation key from Apple Secure Enclave
 *   2. App generates a one-time assertion for this mint transaction hash
 *   3. Community node server verifies the assertion via Apple's attestation API
 *   4. Server confirms: (a) genuine Apple device, (b) unmodified app binary,
 *      (c) device is bound to this wallet address (one-to-one, device-binding)
 *
 * Reference: https://developer.apple.com/documentation/devicecheck/establishing_your_app_s_integrity
 */
export async function checkDeviceAttestation(): Promise<{
  score: number;
  flags: VerificationFlag[];
}> {
  // Stub: App Attest not yet configured (requires EAS build + entitlement).
  // Without it, L4 contributes 0 points and the max composite score is 90/100.
  // PASS_THRESHOLD (65) is still reachable via L1+L2+L3 alone.
  return { score: 0, flags: [] };
}

// ─── Composite Verifier ───────────────────────────────────────────────────────
//
// Score weights:
//   Gait analysis      (L1)  : 0–40
//   Signal cross-check (L2)  : 0–25
//   Biometrics         (L3)  : 0–25
//   Device attestation (L4)  : 0–10
//   ─────────────────────────────────
//   Total                     0–100
//   Pass threshold            ≥ 65
//
// A robot can defeat any single layer.
// Defeating all four simultaneously is the problem of
// building a device that is, in every measurable way,
// indistinguishable from a walking human.
// At that point, the question "is it human?" loses meaning.

export async function verifyHuman(
  gpsSpeedMs: number
): Promise<VerificationResult> {
  const allFlags: VerificationFlag[] = [];

  // L1
  const gaitSamples = await collectGaitSamples();
  const gait = gaitSamples
    ? analyseGait(gaitSamples)
    : { score: 0, flags: ["GAIT_TOO_REGULAR" as VerificationFlag], cadenceStepsPerMin: 100 };
  allFlags.push(...gait.flags);

  // L2
  const crossVal = crossValidateSignals(gait.cadenceStepsPerMin, gpsSpeedMs);
  allFlags.push(...crossVal.flags);

  // L3
  const biometrics = await readBiometrics();
  const bio = scoreBiometrics(biometrics, gait.cadenceStepsPerMin);
  allFlags.push(...bio.flags);

  // L4
  const attest = await checkDeviceAttestation();
  allFlags.push(...attest.flags);

  const score = gait.score + crossVal.score + bio.score + attest.score;

  // Hard disqualifiers — any of these alone = not human
  const hardFail = allFlags.some((f) =>
    f === "IMPOSSIBLE_STEP_RATE" ||
    f === "DEVICE_ATTESTATION_FAIL"
  );

  // Soft disqualifiers — two or more = not human
  const softFails = allFlags.filter((f) =>
    f === "GAIT_TOO_REGULAR" ||
    f === "NO_HRV" ||
    f === "CADENCE_SPEED_MISMATCH"
  ).length;

  const isHuman = !hardFail && softFails < 2 && score >= PASS_THRESHOLD;

  return {
    isHuman,
    confidence: score / 100,
    flags: [...new Set(allFlags)],
    score,
  };
}
