# Contributing to StrideCoin

StrideCoin is an open protocol. Contributions are welcome in any form.

---

## What We Need Most

### Community Partners
The most important contribution is not code — it is a community willing to run a pilot.

StrideCoin can be operated by any group that forms and sustains a walking community:

- **Municipalities and local government** — the natural fit for civic UBI
- **Neighbourhood associations and self-governing communities** — Graeber's model
- **Merchants' guilds and shopping districts** — Payment and Commons circulation
- **Philanthropists and foundations** — funding the Welcome gift as social infrastructure
- **Cooperatives and community land trusts** — member-based governance
- **Any group** that shares a walkable space and a willingness to sustain it

If you represent any of the above and are interested in piloting, please open an issue.

### Wearable Integration

Provider priority reflects global market share:

| Provider | Status | Notes |
|---|---|---|
| HealthKit (Apple) | ✅ Implemented | On-device, highest trust |
| Huawei Health Kit (HMS) | 🔧 Stub | Huawei Developer Account + HMS AppGallery Connect registration required. Cannot use Google Fit as substitute. |
| Google Fit / Health Connect | ✅ Architecture complete | Android build configuration required |
| FitBit (Google) | 🔧 Stub | OAuth credentials required |
| Garmin Connect IQ | ❌ Not yet implemented | |

**Huawei Health Kit** is the highest-priority unimplemented provider.
It requires:
- Huawei Developer Account (developer.huawei.com)
- App registration in HMS AppGallery Connect
- Client ID and Client Secret for OAuth2
- Deep link callback: `stridecoin://huawei-auth`
- Distribution via Huawei AppGallery (in addition to App Store / Google Play)

Reference: https://developer.huawei.com/consumer/en/hms/huaweihealth/

### iOS App Attest
Complete the L4 human verification layer.
See `src/core/humanVerifier.ts` → `checkDeviceAttestation()`.

### Municipal Node Server
A reference implementation of the server-side components:
- Step count verification endpoint
- App Attest assertion verification
- Geographic boundary management (GeoJSON)
- Inter-community federation protocol

### GeoJSON Fence Library
A collection of verified geo-fence boundaries for participating communities.

---

## Code Contributions

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Run the Python tests: `PYTHONPATH=. python tests/test_blockchain.py`
4. Open a pull request with a clear description

---

## Philosophical Contributions

StrideCoin is as much a conceptual argument as a technical system.
If you have thoughts on the design philosophy — especially on the
Graeber, platform theory, or monetary policy connections — open a Discussion.

---

## Before You Contribute

Please read [DISCLAIMER.md](DISCLAIMER.md) and [LIMITATIONS.md](LIMITATIONS.md).
The most important open problems are not technical — they are legal and equity issues.
Contributions that address these are at least as valuable as code contributions.

## Issue Labels

| Label | Meaning |
|---|---|
| `municipal-partner` | City or region interested in piloting |
| `human-verification` | L1–L4 attack/defence improvements |
| `wearable` | New device or API integration |
| `protocol` | Core blockchain or economic design |
| `philosophy` | Conceptual discussion |
