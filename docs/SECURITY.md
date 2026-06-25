# Security: Human Verification Architecture

StrideCoin's biological anchor requires one guarantee:
**only human bodies earn Feet.**

This document describes the four-layer defence against robotic or automated earning.

---

## The Core Problem

A walking robot that carries a smartphone and a wristband could, in principle,
earn Feet on behalf of its owner. This would break the biological ceiling —
the fundamental constraint that distinguishes StrideCoin from every other currency.

The defence strategy is **layered signal fusion**: require consistency across
multiple independent signals that are each difficult to fake in isolation,
and nearly impossible to fake simultaneously.

---

## Attack Surface and Defence Layers

### Layer 1 — Gait Signature Analysis (score: 0–40)

**Attack**: Mechanically vibrate a smartphone to spoof the accelerometer.

**Detection**: Human walking has characteristic, *measurable irregularity*.

- Step-to-step timing varies ±3–10% (natural neuromuscular noise)
- Lateral sway creates medial-lateral acceleration (~0.1–0.4 m/s²)
- Coefficient of variation (CV) of inter-step intervals: 0.03–0.10 for humans

A mechanical shaker produces CV < 0.015 (too regular).
A walking robot on rails produces near-zero lateral sway.
Neither passes the gait analysis.

**Implementation**: `src/core/humanVerifier.ts` → `analyseGait()`

---

### Layer 2 — Multi-Signal Cross-Validation (score: 0–25)

**Attack**: Inject forged HealthKit / Huawei HMS / FitBit API responses with valid-looking step counts.

**Detection**: GPS speed and step cadence must be physically consistent.

```
Expected walking speed = (cadence / 60) × stride_length
                       = (110 steps/min / 60) × 0.72m
                       ≈ 1.32 m/s  (≈ 4.75 km/h)
```
A forged data stream that claims 8,000 steps but shows GPS stationary — or
8,000 steps at 30 km/h — is rejected. Tolerance: ±60% for hills, shuffling, height variation.

**Implementation**: `src/core/humanVerifier.ts` → `crossValidateSignals()`

---

### Layer 3 — Biometric Binding (score: 0–25)

**Attack**: A walking robot that generates real steps, real GPS traces,
and consistent gait patterns.

**Detection**: Heart rate variability (HRV) — the definitive biological signal.

Every human heart beats with subtle irregularity driven by the autonomic
nervous system. This is measured as RMSSD — typically 20–80ms in adults.

**A robot has no autonomic nervous system.**

Additionally, a sedentary human's wristband worn by a walking robot will show:
- Resting heart rate (~65 bpm) while cadence suggests vigorous walking
- Heart rate not rising in response to exertion
- **HR-cadence decoupling** — the smoking gun

Expected HR at 100 steps/min ≈ 90–110 bpm.
A resting human's wristband shows ~65 bpm → flagged as `HR_CADENCE_DECOUPLED`.

**Requires**: Apple Watch or compatible HRV-capable wearable.
Without biometric hardware: partial credit (10/25). Still earnable with strong L1+L2.

**Implementation**: `src/core/humanVerifier.ts` → `readBiometrics()`, `scoreBiometrics()`

---

### Layer 4 — Device Attestation (score: 0–10)

**Attack**: Server-side API injection from non-genuine hardware, emulators, or modified apps.

**Detection**: Apple App Attest provides hardware-backed cryptographic proof that:
- The request originates from a genuine, unmodified Apple device
- The device has not been jailbroken
- Each device is bound to exactly one wallet address (one-to-one)

This blocks all non-Apple-hardware attacks and creates a traceable device identity
for anomaly detection.

**Status**: Stub implementation — requires EAS build + Apple App Attest entitlement.

Without App Attest, L4 contributes 0 points and the composite score is capped
at 90/100 (L1: 40 + L2: 25 + L3: 25). The pass threshold (65/100) remains
reachable via L1+L2+L3 alone. A fully configured device scores 100/100.

**Platform alternatives (not yet implemented)**:
- Android: Google Play Integrity API (equivalent function to App Attest)
- Huawei / Honor: HMS SafetyDetect API (equivalent function to App Attest)

**Implementation**: `src/core/humanVerifier.ts` → `checkDeviceAttestation()`

---

## Composite Scoring

```
Layer 1 — Gait analysis      : 0–40 points
Layer 2 — Signal cross-check : 0–25 points
Layer 3 — Biometrics (HRV)   : 0–25 points
Layer 4 — Device attestation : 0–10 points
──────────────────────────────────────────
Total                         : 0–100 points
Pass threshold                : ≥ 65 points
```
**Hard disqualifiers** (any one = immediate rejection):
- `IMPOSSIBLE_STEP_RATE` — > 220 steps/min
- `DEVICE_ATTESTATION_FAIL` — not a genuine device (iOS only until Android/Huawei L4 implemented)

### Platform Coverage

| Layer | iOS (HealthKit) | Android (Google Fit) | Huawei / Honor (HMS) |
|---|---|---|---|
| L1 Gait analysis | ✅ | ✅ | ✅ |
| L2 GPS × step cross-check | ✅ | ✅ | ✅ |
| L3 Heart rate variability | ✅ (HealthKit) | ⚠️ Not yet (Google Fit HR pending) | ⚠️ Not yet (HMS HR pending) |
| L4 Device attestation | ✅ (App Attest stub) | ⚠️ Not yet (Play Integrity pending) | ⚠️ Not yet (SafetyDetect pending) |
| **Max composite score** | **100/100** | **65/100** | **65/100** |

Android and Huawei devices currently score a maximum of 65/100 (L1+L2 only),
which exactly meets the pass threshold. Full parity requires:
- L3: heart rate data via Google Fit Health Connect / HMS Health Kit
- L4: Google Play Integrity API (Android) / HMS SafetyDetect API (Huawei)

**Soft disqualifiers** (two or more = rejection):
- `GAIT_TOO_REGULAR`
- `NO_HRV`
- `CADENCE_SPEED_MISMATCH`

---

## The Honest Limit

Defeating all four layers simultaneously requires building a device that is,
in every measurable way, indistinguishable from a walking human —
including cardiovascular autonomic response, gait irregularity, and lateral sway.

At that point, the question *"is it human?"* loses its operational meaning.

The protocol's philosophical position: if a machine walks, sweats, and has a heartbeat,
the distinction between machine and human is no longer the protocol's problem to solve.
It becomes a question for philosophy and law.

---

## Key Storage

Private keys never leave the iOS Secure Enclave.

```
Private key  →  iOS Keychain (expo-secure-store)
               keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY
               never serialised, never leaves the device

Public key   →  AsyncStorage (non-sensitive, used for address derivation)
Chain state  →  AsyncStorage (non-sensitive structured data)
```
---

## Transaction Security

Every transaction is signed with ECDSA P-256 before it enters the chain.

```typescript
// Signing
const signature = await sign(txBodyString(tx));   // iOS Secure Enclave
const id        = await sha256({ body, signature }); // SHA-256

// Verification
const valid = await verify(txBody, signature, senderPublicKeyJwk);
```
Gift tokens additionally carry:
- One-time cryptographic nonce (replay prevention)
- Expiry timestamp (30-day TTL)
- Geographic binding (redeemer must be inside geo-fence)
- Optional directed address (prevents interception)

---

## Additional Attack Vectors (Protocol Level)

### Value Laundering and Relay Attack — earn_point Inheritance

**Mitigated by earn_point inheritance.**

Without inheritance, gifting would reset the spatial anchor,
allowing Feet earned at X to be spent anywhere via a chain of gifts.
With inheritance, the earn_point propagates through every gift and transfer:

```
A mints at X (earn_point = X)
A → B: gift at Y (4km) → B's earn_point = X (inherited)
B → C: gift at Z (2km) → C's earn_point = X (inherited)
C spends at 50km from X → spendable = 0
```
The spatial constraint cannot be circumvented by any chain of gifts.

---

### Sybil Attack — Multiple Wallets per Person

**Mitigated by the device-binding biometric identity system.**

One biometric (fingerprint or face) maps to one active wallet per community node.
When a second device registers the same biometric, the first wallet's Mint
privilege is immediately revoked. The revoked wallet's balance dissolves
naturally via the rolling chain (≒ 30 days).

```
Device A (active)    Device B (new registration)
  SDC_aaa ← Mint       SDC_bbb registers same biometric
                        → SDC_aaa: mintRevoked = true
                        → SDC_aaa balance dissolves over 30 days
                        → SDC_bbb becomes active
```
No central database. No registration office visit. The rolling chain's
time-limited nature makes revocation structurally clean.

**Residual risk**: biometric spoofing (e.g. fingerprint lift, 3D face mask).
iOS Secure Enclave includes liveness detection which substantially mitigates
this. It is not a perfect defence, but the attack cost is high relative to
the reward (8,000 Feet ≒ one day's basic living costs: food, clothing, shelter, utilities, and communications).

---

### Velocity Attack — Forcing Block Expiry

MAX_CHAIN_HEIGHT (4,320 blocks) is a fixed ceiling. An attacker who controls
a community node could flood the chain with small transactions, forcing
legitimate blocks — and their unspent Feet — to roll off prematurely.

**Current status**: Not mitigated in the prototype.

**Mitigations under consideration**:
- Minimum block interval (no two blocks within 60 seconds)
- Transaction rate limiting per wallet address
- Municipality node authentication before block submission

---

### GPS Boundary Manipulation

The current circular geo-fence (GeoFence radius) combined with GPS accuracy
of ±5–30 metres means that users standing near the boundary may receive
intermittent in/out status. In practice, someone at the fence edge
could exploit GPS drift to earn Feet while physically outside the boundary.

**Current status**: Partial. The Haversine calculation is precise,
but GPS input accuracy is device-dependent and unverifiable.

**Mitigations under consideration**:
- Inset boundary: enforce fence at radius minus 50m safety margin
- Require sustained in-fence position (5+ consecutive GPS readings) before minting
- GeoJSON polygon boundaries with higher-resolution edge definition

---

## Governance Attack Surface

### Parameter Manipulation

MAX_CHAIN_HEIGHT, REGISTERED_DAILY_CAP, and PASS_THRESHOLD
are hardcoded constants. In a real deployment, whoever controls the
community node can change these constants between releases.

This is a governance risk, not a technical one. A change to REGISTERED_DAILY_CAP
is equivalent to monetary policy. The protocol currently has no mechanism
to prevent a community node from unilaterally inflating the supply.

**Recommendation**: Constitutional parameters should require multi-party
approval (e.g., community node operator + citizen council + independent auditor)
and be logged on-chain with signatures.
