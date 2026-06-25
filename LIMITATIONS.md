# Known Limitations

This document is an honest account of what StrideCoin does not yet do,
what it cannot guarantee, and where the design has unresolved tensions.

Transparency about limitations is part of the protocol's commitment
to auditability. The same principle that makes the money supply visible
should make the system's weaknesses visible.

---

## Technical Limitations

### Not Yet Implemented

**Municipal node server**
The server-side components — step verification endpoint, App Attest assertion
verification, geographic boundary management, inter-node federation —
are not implemented. The current system runs entirely on-device.
A real deployment requires a trusted (or trustless) node infrastructure.

**Multi-node consensus**
When multiple nodes operate within a community, there is no fork resolution
mechanism. The rolling blockchain design does not specify how nodes agree
on the canonical chain when blocks arrive out of order or from multiple sources.

**iOS App Attest (L4 human verification)**
The fourth layer of the human verification stack is a stub.
Full implementation requires an EAS build with the App Attest entitlement
and a server-side verification endpoint. Without it, the composite human
verification score is capped at 90/100, not 100/100.

**Huawei Health Kit (HMS)**
Huawei / Honor devices cannot use Google Fit — they require Huawei Health Kit (HMS Core).
An implementation stub exists in `stepProviders.ts`. Activation requires a
Huawei Developer Account, HMS AppGallery Connect registration, and distribution
via Huawei AppGallery in addition to App Store / Google Play.

**Android support (Google Fit / Health Connect)**
Architecture is complete in `stepProviders.ts`. Requires Android build
configuration and testing.

**FitBit**
Architecture is complete in `stepProviders.ts` with full API implementation.
FitBit OAuth credentials (developer app registration) are required before use.

**Garmin Connect IQ**
Not yet implemented.

**GeoJSON polygon boundaries**
The current geo-fence uses a circular radius. Real community boundaries
are irregular polygons. Production deployment requires GeoJSON boundary files
for each participating community.

---

### Known Weaknesses in Human Verification

**Layer 1 threshold exposure**
The gait analysis thresholds (CV < 0.015 = mechanical) are public.
A sufficiently motivated attacker can build a device that produces
gait signatures within the human range. The system raises the cost
of attack; it does not make attack impossible.

**Layer 3 without Apple Watch**
Users without an HRV-capable wearable receive only 10/25 points
for the biometric layer. The composite score can still reach the
pass threshold (65/100) via strong L1 and L2 scores, but the
biological binding is weaker.

**The honest limit**
Defeating all four verification layers simultaneously requires building
a device that is, in every measurable way, indistinguishable from a
walking human — including cardiovascular autonomic response, gait
irregularity, and lateral sway. At that point, the question
"is it human?" becomes a question for philosophy and law, not engineering.

---

### Goodhart's Law

When Feet become a financial incentive, walking behaviour changes.
People may walk routes they would not otherwise choose, at paces
optimised for step count rather than enjoyment or health.
The measurement changes the thing being measured.
This is not a bug that can be fixed — it is a structural feature
of any incentive system, and should be monitored in any pilot.

---

## Design Tensions

### initiationDays must exceed the Feet rolling window

`initiationDays` must be set greater than the Feet rolling window
(currently ~30 days at `MAX_CHAIN_HEIGHT` = 4,320 blocks × 10 min).

If `initiationDays` is shorter than the rolling window, a person could
revert to Outsider while Feet earned during their Insider period are
still valid — a coherent but unintended state.

The protocol does not enforce this constraint. Communities are responsible
for setting a valid value. The recommended default of 1,000 days satisfies
this constraint by a large margin.

### Immutability vs. Privacy

StrideCoin's rolling chain dissolves blocks approximately 30 days after they
are created — so records are not permanent in the traditional blockchain sense.
However, within the active window, personal data — GPS coordinates, step counts,
timestamps — recorded on-chain cannot be selectively deleted. A user cannot
request erasure of a specific transaction without invalidating the chain.

After 30 days, the data dissolves automatically. Before that, it cannot be
individually removed.

This partial immutability is still in tension with:
- GDPR Article 17 (right to erasure) — which requires deletion on request,
  not merely eventual automatic dissolution
- The general principle that health data should be under the subject's control

Possible mitigations (not yet implemented):
- Zero-knowledge proofs to verify location without recording coordinates
- On-device chain storage only (no shared ledger)
- Hashed or anonymised location data

This tension is unresolved. Any EU deployment must address it.

### The Walking Condition and Disability

StrideCoin's biological issuance mechanism — 1 step = 1 Foot — structurally
excludes people who cannot walk: wheelchair users, people with mobility
impairments, the severely ill, and others.

This is the most serious equity limitation in the current design.

The Gift function (particularly the **Welcome** type) is a partial mitigation:
community members can transfer Feet to those who cannot earn them directly.
But this is a discretionary act, not a structural guarantee.

**The current design does not solve this.** A complete system would require:

- An alternative earning mechanism for non-ambulatory users
  (e.g., other forms of physical activity, community service, caregiving)
- A minimum unconditional floor independent of physical activity
- Formal policy design in collaboration with disability rights organisations

Until these are addressed, StrideCoin should not be described as a
*universal* basic income — it is a *pedestrian* basic income,
with all the exclusions that implies.

### Smartphone Dependency

The people most likely to benefit from a basic income floor are often
those least likely to own a smartphone. The current implementation
requires one of the following:

- iPhone with HealthKit support
- Huawei / Honor device with HMS Core (stub — activation pending)
- Android device with Google Fit / Health Connect (Android build pending)
- FitBit device with OAuth credentials (activation pending)

In practice, only the iPhone path is currently functional on a real device.

Mitigations (not yet implemented):
- Low-cost dedicated pedometer devices with NFC tap-to-earn
- Municipal kiosk terminals for step verification
- Shared-device models for community centres

### The Tribute Paradox

The **Tribute** gift type allows voluntary payment to the community.
This is philosophically coherent — the platform commitment principle —
but it creates a design tension:

If Tribute becomes expected or socially pressured, it is no longer
voluntary. If it remains purely voluntary, it may be insufficient
to fund the infrastructure it is meant to support.
The line between voluntary tribute and informal taxation is unstable.

---

## What StrideCoin Is Not

- It is not a solution to poverty (it is a floor, not a ceiling)
- It is not universal in the strict sense (walking is required)
- It is not private (on-chain data is visible within the community)
- It is not permanent (Feet dissolve — this is a feature, but also a limit)
- It is not interoperable (by design — but this limits its scope)
- It is not yet real (no community has deployed it)

---

## Protocol-Level Attack Gaps

### Mitigated

**Sybil Attack**
Mitigated by the device-binding biometric identity system (see `docs/SECURITY.md`).

One biometric = one active wallet. When a second device registers the same
biometric, the first wallet's Mint privilege is immediately revoked.
Its balance dissolves naturally via the rolling chain.

Residual risk: biometric spoofing (e.g. lifted fingerprint, 3D face mask).
iOS Secure Enclave liveness detection substantially mitigates this.

**Value Laundering / Relay Attack**
Mitigated by earn_point inheritance (see `docs/SECURITY.md`).
The spatial anchor propagates through all gifts and transfers.
Gifting cannot relocate the earn_point, so spatial constraints cannot
be circumvented by any chain of transfers.

### Not Yet Mitigated

**Human Verification — Android and Huawei parity gap**
On iOS, all four verification layers (L1–L4) are available, giving a maximum
composite score of 100/100. On Android and Huawei devices, only L1 (gait) and
L2 (GPS × step) are currently implemented, giving a maximum of 65/100 — exactly
at the pass threshold with no margin. Two layers remain unimplemented per platform:

- L3 heart rate variability: requires Google Fit Health Connect (Android)
  or HMS Health Kit heart rate API (Huawei / Honor)
- L4 device attestation: requires Google Play Integrity API (Android)
  or HMS SafetyDetect API (Huawei / Honor)

Until implemented, Android and Huawei users have a narrower security margin
than iOS users. A strong L1+L2 score still passes; a weak reading in either
layer would fail.

**Velocity Attack**
Flooding the chain with transactions can force legitimate blocks to expire.
There is no block rate limiting or minimum interval in the current prototype.

**GPS Boundary Exploitation**
Near-boundary GPS drift can allow users physically outside the fence to
intermittently pass the geo-fence check. A 50m safety inset is recommended
but not yet implemented.

**Package Dependency Decay**
The Expo version (~51.0.0) and associated packages will become outdated.
`expo-health` in particular depends on Apple's HealthKit API, which changes
with each major iOS release. Without active maintenance, the step-counting
core may break silently after an iOS update.

---

## What Would Make It Better

In rough priority order:

1. Legal analysis per target jurisdiction
2. Privacy-preserving location proof (Zero-Knowledge Proof: proving GPS is inside the geo-fence without revealing the actual coordinates)
3. Alternative earning for non-ambulatory users
4. Huawei Health Kit (HMS) — stub complete; Huawei Developer Account and AppGallery Connect required
5. Android / Google Fit — architecture complete; Android build configuration required
6. FitBit — architecture complete; OAuth credentials required
7. Garmin Connect IQ — not yet implemented
8. L3/L4 human verification for Android (Google Fit HR + Play Integrity API)
9. L3/L4 human verification for Huawei / Honor (HMS HR + SafetyDetect API)
10. Municipal node server implementation
11. Multi-node consensus protocol
12. Independent security audit of `crypto.ts`
13. Full iOS App Attest integration
9. GeoJSON boundary library for pilot cities
10. Longitudinal study of Goodhart effects in a pilot deployment
