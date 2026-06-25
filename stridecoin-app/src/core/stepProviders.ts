/**
 * StrideCoin — Step Providers
 * ============================
 * Unified abstraction over HealthKit (iOS), Google Fit (Android),
 * FitBit (cloud API via OAuth2), and Huawei Health Kit (HMS Core).
 *
 * Provider priority (runtime selection):
 *   1. HealthKit   — iOS / Apple Watch (on-device)
 *   2. Huawei HMS  — Huawei / Honor devices (HMS ecosystem — cannot use Google Fit)
 *   3. Google Fit  — Android / Wear OS (Google ecosystem)
 *   4. FitBit      — supplementary cloud provider (OAuth2)
 *
 * Trust policy:
 *   All four providers are treated as equivalent for issuance purposes.
 *   Both yield REGISTERED_DAILY_CAP = 8,000 Feet/day.
 *
 *   Rationale: Huawei Health Kit, FitBit (Alphabet/Google), and Google Fit
 *   are operated by large, auditable corporations with strong reputational
 *   incentives against data manipulation. The marginal fraud risk from
 *   cloud-routing is judged acceptable relative to the inclusivity benefit
 *   of supporting the full range of major hardware ecosystems.
 *
 *   The distinction between providers is logged for audit purposes only —
 *   it does not affect issuance.
 */

import * as Health from "expo-health";
import * as SecureStore from "expo-secure-store";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProviderType = "healthkit" | "googlefit" | "fitbit" | "huawei";

export interface StepReading {
  steps:        number
  heartRate:    number | null   // bpm
  hrv:          number | null   // ms (RMSSD or SDNN)
  provider:     ProviderType
  from:         Date
  to:           Date
  fetchedAt:    number
}

export interface StepProvider {
  type:         ProviderType
  isAvailable():  Promise<boolean>
  requestPermissions(): Promise<boolean>
  getReading(from: Date, to: Date): Promise<StepReading>
}

// ─── HealthKit Provider (iOS) ─────────────────────────────────────────────────

export class HealthKitProvider implements StepProvider {
  type: ProviderType = "healthkit";

  async isAvailable(): Promise<boolean> {
    try {
      return await Health.isAvailableAsync();
    } catch {
      return false;
    }
  }

  async requestPermissions(): Promise<boolean> {
    try {
      const result = await Health.requestPermissionsAsync({
        read: [
          Health.HealthDataType.StepCount,
          Health.HealthDataType.HeartRate,
          Health.HealthDataType.HeartRateVariabilitySDNN,
        ],
      });
      return result.granted ?? false;
    } catch {
      return false;
    }
  }

  async getReading(from: Date, to: Date): Promise<StepReading> {
    let steps = 0;
    let heartRate: number | null = null;
    let hrv: number | null = null;

    try {
      steps = (await Health.getStepCountAsync(from, to)) ?? 0;
    } catch {}

    try {
      const hr = await Health.getLatestQuantitySampleAsync(
        Health.HealthDataType.HeartRate, from, to
      );
      heartRate = hr?.quantity ?? null;
    } catch {}

    try {
      const hrvSample = await Health.getLatestQuantitySampleAsync(
        Health.HealthDataType.HeartRateVariabilitySDNN, from, to
      );
      hrv = hrvSample?.quantity ?? null;
    } catch {}

    return { steps, heartRate, hrv, provider: "healthkit", from, to, fetchedAt: Date.now() };
  }
}

// ─── Google Fit Provider (Android) ───────────────────────────────────────────
//
// Uses expo-health on Android (which wraps Google Fit / Health Connect).
// Structurally identical to HealthKit from StrideCoin's perspective.

export class GoogleFitProvider implements StepProvider {
  type: ProviderType = "googlefit";

  async isAvailable(): Promise<boolean> {
    try {
      // expo-health on Android connects to Health Connect
      return await Health.isAvailableAsync();
    } catch {
      return false;
    }
  }

  async requestPermissions(): Promise<boolean> {
    try {
      const result = await Health.requestPermissionsAsync({
        read: [
          Health.HealthDataType.StepCount,
          Health.HealthDataType.HeartRate,
        ],
      });
      return result.granted ?? false;
    } catch {
      return false;
    }
  }

  async getReading(from: Date, to: Date): Promise<StepReading> {
    let steps = 0;
    let heartRate: number | null = null;

    try {
      steps = (await Health.getStepCountAsync(from, to)) ?? 0;
    } catch {}

    try {
      const hr = await Health.getLatestQuantitySampleAsync(
        Health.HealthDataType.HeartRate, from, to
      );
      heartRate = hr?.quantity ?? null;
    } catch {}

    return {
      steps, heartRate, hrv: null,
      provider: "googlefit", from, to, fetchedAt: Date.now(),
    };
  }
}

// ─── Huawei Health Kit Provider (HMS Core) ───────────────────────────────────
//
// Huawei Health Kit is part of HMS (Huawei Mobile Services) —
// a full alternative to Google Mobile Services, required on Huawei/Honor
// devices since 2019 (US export restrictions).
//
// Huawei / Honor devices cannot use Google Fit — HMS Core is required.
//
// Implementation:
//   HMS Health Kit uses OAuth2 with Huawei's own account system (HUAWEI ID).
//   Steps, heart rate, and activity data are available via REST API.
//   Requires: Huawei Developer Account + HMS Core 5.x on device.
//
// References:
//   https://developer.huawei.com/consumer/en/hms/huaweihealth/
//   https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/overview-0000001052940104
//
// Note: Huawei devices do NOT support Google Play or Google Fit.
//   This provider is the only way to reach the HMS ecosystem.

import * as WebBrowser from "expo-web-browser";

const HUAWEI_TOKEN_KEY = "stridecoin_huawei_token";

export interface HuaweiToken {
  accessToken:  string;
  refreshToken: string;
  userId:       string;
  expiresAt:    number;
}

export class HuaweiHealthProvider implements StepProvider {
  type: ProviderType = "huawei";

  async isAvailable(): Promise<boolean> {
    const token = await this.getToken();
    return token !== null && Date.now() < token.expiresAt;
  }

  async requestPermissions(): Promise<boolean> {
    // Huawei Health Kit OAuth2 flow via Huawei ID
    // Scopes: https://www.huawei.com/minisite/healthlab/en/data.html
    //   https://www.huawei.com/healthkit/step.read
    //   https://www.huawei.com/healthkit/heartrate.read
    //
    // Full implementation requires:
    //   1. Huawei Developer Account (developer.huawei.com)
    //   2. App registration in HMS AppGallery Connect
    //   3. Client ID and Client Secret
    //   4. Deep link callback: stridecoin://huawei-auth
    //
    // Authorization endpoint:
    //   https://oauth-login.cloud.huawei.com/oauth2/v3/authorize
    console.warn("[Huawei] OAuth flow not yet implemented — stub");
    return false;
  }

  async getReading(from: Date, to: Date): Promise<StepReading> {
    const token = await this.getToken();
    if (!token) {
      return {
        steps: 0, heartRate: null, hrv: null,
        provider: "huawei", from, to, fetchedAt: Date.now(),
      };
    }

    let steps = 0;
    let heartRate: number | null = null;

    try {
      // HMS Health Kit: Step Count
      // POST https://health-api.cloud.huawei.com/healthkit/v1/datastore/query
      const body = {
        dataTypeName: "com.huawei.continuous.steps.delta",
        startTime:    from.getTime().toString(),
        endTime:      to.getTime().toString(),
        timeUnit:     "MILLISECONDS",
      };
      const res = await fetch(
        "https://health-api.cloud.huawei.com/healthkit/v1/datastore/query",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const points = data.group?.[0]?.dataset?.[0]?.point ?? [];
        steps = points.reduce(
          (sum: number, p: { value: Array<{ intVal: number }> }) =>
            sum + (p.value?.[0]?.intVal ?? 0),
          0
        );
      }
    } catch {}

    try {
      // HMS Health Kit: Heart Rate
      // POST https://health-api.cloud.huawei.com/healthkit/v1/datastore/query
      const body = {
        dataTypeName: "com.huawei.instantaneous.heart.rate",
        startTime:    from.getTime().toString(),
        endTime:      to.getTime().toString(),
        timeUnit:     "MILLISECONDS",
      };
      const res = await fetch(
        "https://health-api.cloud.huawei.com/healthkit/v1/datastore/query",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const points = data.group?.[0]?.dataset?.[0]?.point ?? [];
        if (points.length > 0) {
          const last = points[points.length - 1];
          heartRate = last.value?.[0]?.fpVal ?? null;
        }
      }
    } catch {}

    return {
      steps, heartRate, hrv: null,
      provider: "huawei", from, to, fetchedAt: Date.now(),
    };
  }

  async getToken(): Promise<HuaweiToken | null> {
    try {
      const raw = await SecureStore.getItemAsync(HUAWEI_TOKEN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async saveToken(token: HuaweiToken): Promise<void> {
    await SecureStore.setItemAsync(
      HUAWEI_TOKEN_KEY,
      JSON.stringify(token),
      { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
    );
  }
}

// ─── FitBit Provider (OAuth2 / Cloud API) ────────────────────────────────────
//
// FitBit data routes through FitBit Cloud (Alphabet/Google infrastructure).
// This is architecturally different from HealthKit (on-device) but is
// treated as equivalent for issuance purposes.
//
// FitBit is used as a secondary sensor attached to the primary wallet device.
// The primary device (iPhone or Android) handles Mint; FitBit supplies steps.
//
// OAuth token is stored in iOS Keychain / Android Keystore.

const FITBIT_TOKEN_KEY = "stridecoin_fitbit_token";

export interface FitBitToken {
  accessToken:  string
  refreshToken: string
  userId:       string
  expiresAt:    number
}

export class FitBitProvider implements StepProvider {
  type: ProviderType = "fitbit";

  async isAvailable(): Promise<boolean> {
    const token = await this.getToken();
    return token !== null && Date.now() < token.expiresAt;
  }

  async requestPermissions(): Promise<boolean> {
    // FitBit OAuth is handled via expo-web-browser + deep link
    // Full implementation requires FitBit developer app credentials
    // See: https://dev.fitbit.com/build/reference/web-api/authorization/
    // Scopes needed: activity, heartrate
    console.warn("[FitBit] OAuth flow not yet implemented — stub");
    return false;
  }

  async getReading(from: Date, to: Date): Promise<StepReading> {
    const token = await this.getToken();
    if (!token) {
      return { steps: 0, heartRate: null, hrv: null, provider: "fitbit", from, to, fetchedAt: Date.now() };
    }

    let steps = 0;
    let heartRate: number | null = null;

    try {
      // FitBit Activities API: /1/user/-/activities/steps/date/[date]/[date].json
      const dateStr = this.toFitBitDate(from);
      const endStr  = this.toFitBitDate(to);

      const stepsRes = await fetch(
        `https://api.fitbit.com/1/user/-/activities/steps/date/${dateStr}/${endStr}.json`,
        { headers: { Authorization: `Bearer ${token.accessToken}` } }
      );
      if (stepsRes.ok) {
        const data = await stepsRes.json();
        const entries = data["activities-steps"] ?? [];
        steps = entries.reduce((sum: number, e: { value: string }) => sum + parseInt(e.value, 10), 0);
      }
    } catch {}

    try {
      // FitBit Heart Rate API: /1/user/-/activities/heart/date/[date]/1d.json
      const dateStr = this.toFitBitDate(from);
      const hrRes = await fetch(
        `https://api.fitbit.com/1/user/-/activities/heart/date/${dateStr}/1d.json`,
        { headers: { Authorization: `Bearer ${token.accessToken}` } }
      );
      if (hrRes.ok) {
        const data = await hrRes.json();
        const summary = data["activities-heart"]?.[0]?.value;
        heartRate = summary?.restingHeartRate ?? null;
      }
    } catch {}

    return { steps, heartRate, hrv: null, provider: "fitbit", from, to, fetchedAt: Date.now() };
  }

  private toFitBitDate(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  async getToken(): Promise<FitBitToken | null> {
    try {
      const raw = await SecureStore.getItemAsync(FITBIT_TOKEN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async saveToken(token: FitBitToken): Promise<void> {
    await SecureStore.setItemAsync(
      FITBIT_TOKEN_KEY,
      JSON.stringify(token),
      { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
    );
  }
}

// ─── Provider Factory ─────────────────────────────────────────────────────────
//
// Selects the best available provider at runtime.
// Priority: HealthKit (iOS) > Huawei HMS > Google Fit (Android) > FitBit (any, if connected)
// FitBit is used as supplementary when native provider is also available,
// taking the higher step count.

export async function getBestProvider(): Promise<StepProvider> {
  // Priority reflects global market share and ecosystem exclusivity:
  //   1. HealthKit   — iOS/Apple Watch (on-device, highest trust)
  //   2. Huawei HMS  — Huawei/Honor (cannot use Google Fit)
  //   3. Google Fit  — Android/Wear OS
  //   4. FitBit      — supplementary cloud provider
  const hk = new HealthKitProvider();
  if (await hk.isAvailable()) return hk;

  const hw = new HuaweiHealthProvider();
  if (await hw.isAvailable()) return hw;

  const gf = new GoogleFitProvider();
  if (await gf.isAvailable()) return gf;

  const fb = new FitBitProvider();
  if (await fb.isAvailable()) return fb;

  // Fallback: accelerometer-only via humanVerifier gait detection
  return hk; // will return 0 steps gracefully
}

export async function getStepReading(): Promise<StepReading> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = new Date();

  const provider = await getBestProvider();

  // If FitBit is also connected alongside a primary provider,
  // use the higher step count (benefit of the doubt to the user).
  const nativeReading = await provider.getReading(today, now);

  const fb = new FitBitProvider();
  if (provider.type !== "fitbit" && await fb.isAvailable()) {
    const fitbitReading = await fb.getReading(today, now);
    if (fitbitReading.steps > nativeReading.steps) {
      return fitbitReading;
    }
  }

  return nativeReading;
}
