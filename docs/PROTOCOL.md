# Protocol Specification

## Currency Unit

| Amount | Unit |
|---|---|
| 1 | 1 Foot |
| 2 or more | Feet |
| Symbol | `ft` |

---

## Parameters

| Parameter | Value | Rationale |
|---|---|---|
| `REGISTERED_DAILY_CAP` | 8,000 Feet | Biological ceiling: biometric-verified wallets (8,000 steps ≈ health-promoting walk) |
| `MAX_CHAIN_HEIGHT` | 4,320 blocks | ~30 days — rolling window for both Feet and gift tokens |
| `SPEND_FULL_KM` | 6.4 km | Full value within this radius of earn point |
| `SPEND_ZERO_KM` | 12.8 km | Zero value beyond this radius of earn point |
| `DECAY_STEP_KM` | 0.0008 km | 80 cm per 1 Foot lost (linear decay) |
| `PASS_THRESHOLD` | 65 / 100 | Minimum composite score (L1–L4) to authorise Mint. Without App Attest (L4), max score is 90/100; threshold is still reachable. |

---

## Issuance

```
1 step = 1 Foot
Registered wallet:   8,000 Feet/day  (biological ceiling)
Maximum theoretical supply = population × 8,000 Feet/day
```
Steps are verified via Apple HealthKit, Huawei Health Kit (HMS), Google Fit / Health Connect, or FitBit.
Before minting, the human verification system (see `docs/SECURITY.md`) computes
a composite score (0–100) across four layers. A score ≥ `PASS_THRESHOLD` (65)
is required to authorise the Mint. This ensures that only human walkers earn Feet.
No other mechanism can issue Feet.

---

## Rolling Blockchain

StrideCoin's chain is **height-limited**. When a new block is added that would exceed
`MAX_CHAIN_HEIGHT`, the oldest block is removed. Its unspent Feet are dissolved and
added to the `dissolvedFeet` counter in chain state.

```
Block N-3 → Block N-2 → Block N-1 → Block N   ← new block added
     ↓
Block N-2 → Block N-1 → Block N   → Block N+1  ← N-3 dissolved
```
This implements the **patent model** rather than property rights:
Feet are a time-limited usage right, not permanent ownership.

---

## Transaction Types

| Type | Sender | Effect |
|---|---|---|
| `MINT` | `"MINT"` | Issues Feet from steps — biological issuance |
| `GIFT_SEND` | wallet address | Debits sender in a gift redemption |
| `GIFT_RECEIVE` | wallet address | Credits receiver in a gift redemption |

### Gift Semantics — `GiftType`

Every `GIFT_SEND` / `GIFT_RECEIVE` pair carries a `giftType` field encoding the social meaning of the transfer:

| GiftType | Recipient | Social act | Philosophical anchor |
|---|---|---|---|
| `WELCOME` | Newcomer | Community receives the arriving person | Graeber — assurance of being welcomed |
| `TRIBUTE` | Municipality | Lightest possible civic payment | Democratic platform theory — commitment to survival |
| `PAYMENT` | Service provider | Local currency for local exchange | Gesell — demurrage & circulation |
| `COMMONS` | Infrastructure builders | Value returned to those who make walking possible | Gehl — life between buildings |

`giftType` is recorded in the chain and surfaced in the audit report's `giftBreakdown` field.
It allows any citizen or auditor to see not just *how much* was shared, but *how*.

```typescript
export type GiftType = "WELCOME" | "TRIBUTE" | "PAYMENT" | "COMMONS";
```
Every transaction contains:

```typescript
{
  id:         string   // SHA-256 of body + signature
  type:       TxType
  sender:     string   // wallet address or "MINT"
  receiver:   string
  amount:     number   // in Feet
  steps:      number   // 0 for gifts
  latitude:   number
  longitude:  number
  timestamp:  number   // Unix ms
  nonce:      string   // random 16-byte hex — replay prevention
  signature:  string   // ECDSA P-256 over body (base64)
  giftNonce?: string   // links GIFT_RECEIVE to original gift token
}
```
---

## Geographic Constraint — for Earning (Mint)

**This constraint applies to Mint transactions only.**
Steps can only be converted to Feet inside the community's geo-fence.
This ensures that issuance is tied to local civic presence.

```typescript
interface GeoFence {
  name:       string
  centerLat:  number
  centerLng:  number
  radiusKm:   number
}
```
Distance is computed using the Haversine formula.
Mint transactions where `haversine(userLocation, fenceCenter) > radiusKm` are rejected.

Production deployment should use GeoJSON polygon boundaries, not circles.

**Note**: The geo-fence does *not* restrict spending. Spending is governed by
the Spatial Decay model below, which is anchored to the earn point, not the
municipal boundary. A community that straddles two municipalities can spend
Feet freely within walking distance, regardless of which side of the boundary
the Feet were earned on.

---

## Spatial Decay — D-Model (for Spending)

**This constraint applies to spending and gift transactions.**
The geo-fence governs where Feet can be *earned*; spatial decay governs
where they can be *spent*.

Each Foot is anchored to the GPS coordinates where it was earned.
The spendable value at a given location decays linearly with distance
from that earn point.

Municipal boundaries are administrative conventions; walking distance is physical.
A community that straddles a municipal boundary is still one community.

### Zones

```
Zone 1: distance ≤ 6.4 km   → full amount spendable
Zone 2: 6.4 km < d ≤ 12.8 km → linear decay: −1 Foot per 80 cm
Zone 3: distance > 12.8 km  → 0 Feet spendable
```
### Reference: Talianki Settlement

The Talianki settlement (c. 3800 BCE, Ukraine, diameter ≈ 1.5–2 km),
cited by Graeber & Wengrow in *The Dawn of Everything* as evidence of
large-scale non-hierarchical community organisation, defines the natural
unit of StrideCoin circulation. The full-value radius (6.4 km) encompasses
many such communities within a single day's walk.

### earnPoint inheritance

Each transaction carries an `earnPoint` — the GPS coordinates of the original MINT.

- **MINT**: `earnPoint = { lat, lng }` of the minting location
- **GIFT_RECEIVE**: `earnPoint` inherited from the sender's MINT
- **Transfer**: `earnPoint` inherited from the sender's largest spendable MINT

Gifting does not relocate the spatial anchor. A Foot earned at X can only
be spent near X, regardless of how many times it has been gifted.

This prevents two attacks:
- **Value laundering**: gifting to remove the spatial constraint
- **Relay attack**: chaining gifts to move value to a distant location

### Calculation

```typescript
spendableFromTx(tx, spendLat, spendLng):
  anchor = tx.earnPoint ?? { lat: tx.latitude, lng: tx.longitude }
  d = haversine(anchor.lat, anchor.lng, spendLat, spendLng)
  if d ≤ 6.4:   return tx.amount
  if d ≥ 12.8:  return 0
  decay = floor((d - 6.4) / 0.0008)
  return max(0, tx.amount - decay)

getSpendableBalance(state, spendLat, spendLng):
  // Both MINT and GIFT_RECEIVE use earnPoint anchor
  spendable = Σ spendableFromTx(tx) for MINT and GIFT_RECEIVE
  return max(0, spendable − outflows)
```
### Implications for inter-community geo-fences

When a community straddles two or more administrative boundaries:
- Feet earned on either side of the boundary are spendable within 6.4 km
- No administrative action is needed to "join" municipalities
- The community defines itself by where people walk and spend, not by lines on a map

---

## Gift Token Protocol

### Creation

1. Sender verifies balance ≥ amount within geo-fence
2. Amount must be ≤ sender's spendable balance at the gift location
3. Sender signs `GiftPayload` with ECDSA P-256 (iOS Secure Enclave)
4. Token includes: `senderAddress`, `receiverAddress` (optional), `amount`, `expiresAt`, `nonce`, `signature`
5. Token is encoded as JSON and displayed as a QR code

### Redemption — verification order

1. Receiver must be inside geo-fence
2. Signature must be valid against sender's public key
3. Token must not be expired (`Date.now() < expiresAt`)
4. Nonce must not appear in `redeemedNonces` (replay guard)
5. If `receiverAddress` is set, it must match the receiver's wallet
6. Paired `GIFT_SEND` + `GIFT_RECEIVE` transactions are mined into the chain
7. Nonce added to `redeemedNonces` — permanent

---

## Out of Scope: Funding and Exchange

The following questions are intentionally left open.
Each community adopting StrideCoin is expected to determine
these according to its own governance:

- **Exchange rate**: How many Feet equal one unit of legal currency, if at all
- **Redemption**: Whether and how Feet can be converted to legal currency,
  and by whom (individuals, merchants, organisations)
- **Issuance cap**: Whether to set an annual ceiling based on available funds
- **Funding source**: Tax revenue, community fund, philanthropy, or other
- **Merchant registration**: Who qualifies to receive Payment in Feet
- **`initiationDays`**: How many consecutive days of walking are required for Insider status (recommended default: 1,000). Must be greater than the Feet rolling window (~30 days at current `MAX_CHAIN_HEIGHT`). Setting `initiationDays` shorter than the rolling window would mean Insider status could lapse while Feet earned during that period are still valid — a coherent but unintended state.
- **`fence.radiusKm`**: The radius of the community's geo-fence

The protocol defines the mechanics of earning, spending, and gifting.
It does not define the relationship between Feet and legal tender.
That relationship — if any — is a political and economic decision
belonging to the community, not to the protocol.

---

## Insider and Outsider

StrideCoin distinguishes two membership states within a community:

### Outsider (biometric-registered wallet)
- Can hold a wallet
- Can receive and send all 4 gift types (WELCOME, TRIBUTE, PAYMENT, COMMONS)
- **Cannot Mint** Feet

### Insider (completed initiation)
- All Outsider capabilities
- **Can Mint** Feet (up to `REGISTERED_DAILY_CAP` per day)

### The "death valley"

For the first `initiationDays` of a community's existence,
no one is an Insider. No Feet are Minted. No Welcome gifts are sent.
The community exists only as a record of walking.
On the day the first person completes initiation, the community comes alive.

### WalkProof

```typescript
interface WalkProof {
  date:          string   // YYYY-MM-DD
  walletAddress: string
  communityId:   string
  latitude:      number   // inside community geo-fence
  longitude:     number
  hasWalked:     boolean  // true = ≥ 1 step recorded
  signature:     string   // ECDSA P-256
}
```

WalkProofs are stored in a rolling window of `initiationDays` days.
Proofs older than `initiationDays` days are pruned automatically.
After reverting to Outsider, all WalkProofs age out of the window.
What is not renewed, fades.

### Initiation and Maintenance

```
Constraint:
  initiationDays must be greater than the Feet rolling window
  (currently ~30 days). This ensures that the period required
  to gain — and lose — Insider status exceeds the lifetime of
  any Feet earned during that period.

Becoming an Insider (Outsider → Insider):
  initiationDays CONSECUTIVE WalkProofs required — no calendar day skipped.
  All WalkProofs must be inside the community's geo-fence.
  A skipped day resets the streak to zero.

Maintaining Insider status:
  daysSinceLastWalk < initiationDays → still Insider

Reverting (Insider → Outsider):
  daysSinceLastWalk >= initiationDays → Outsider
  A fresh initiationDays-day consecutive streak must be built from scratch.

Streak display:
  A gap > 1 day resets the displayed streak to 1,
  but does not affect Insider status or the 'since' date.

Symmetry:
  initiationDays to enter.
  initiationDays of absence to leave.
```

### Multiple communities

A person may be an Insider in multiple communities by completing
initiation in each. Walking in community A does not count toward
community B's initiation requirement.

---

## Biometric Identity — Device-Binding

StrideCoin uses a device-binding identity system:
**one biometric = one active wallet**, enforced on-device with no central database.

### Key properties

- Biometric template never leaves the device (iOS Secure Enclave / Android StrongBox)
- A `biometricCommitment` is derived on-device: `SHA-256(deviceSecret || communityId || "stridecoin-v1")`
- Different `communityId` salts → different commitments for the same person across communities (unlinkable)
- Commitment is one-way: biometric cannot be reconstructed from it

### Device switch (device-binding)

When a user registers on a new device:

1. New device derives the same `biometricCommitment` (same biometric + same communityId)
2. Community node detects the collision
3. Previous wallet's `mintRevoked` flag is set to `true`
4. Previous wallet's balance dissolves naturally via the rolling chain (≒ 30 days)
5. New wallet becomes the active wallet

No registration office visit required. No central database. The rolling chain's
time-limited nature makes revocation structurally clean: unspent Feet dissolve
within 30 days regardless.

### Biometric registration requirement

Minting Feet requires biometric registration (`biometricCommitment !== null`).
A wallet without registration cannot Mint. This is enforced in `mintFeet()`.

Receiving gifts (`GIFT_RECEIVE`) does not require registration.
A newcomer can receive a Welcome gift and spend it before registering.
This preserves the Graeberean "assurance of being received" —
arrival precedes the requirement to earn.

---

## Step Providers

StrideCoin abstracts over four step data sources, all treated as equivalent
for issuance purposes:

| Provider | Platform | Data path | Status | Daily cap |
|---|---|---|---|---|
| HealthKit | iOS / Apple Watch | On-device (Secure Enclave) | ✅ Implemented | 8,000 Feet |
| Huawei Health Kit (HMS) | Huawei / Honor | On-device (HMS Core) | 🔧 Stub | 8,000 Feet |
| Google Fit / Health Connect | Android | On-device | 🔧 Architecture complete | 8,000 Feet |
| FitBit Web API | Any (via OAuth2) | FitBit Cloud → device | 🔧 Architecture complete | 8,000 Feet |

**Trust policy**: All four providers are treated as equivalent for issuance.
Cloud-routing (FitBit, HMS) is architecturally different from on-device
(HealthKit, Google Fit) but the marginal fraud risk is judged acceptable
relative to the inclusivity benefit of supporting all major hardware ecosystems.

**Priority**: HealthKit → Huawei HMS → Google Fit → FitBit.
When both a native provider and FitBit are connected, the higher step
count is used (benefit of the doubt to the user).

**Note on Huawei / Honor**: These devices cannot use Google Fit — HMS Core
is the only supported path. Activation requires a Huawei Developer Account
and HMS AppGallery Connect registration.

### FitBit as secondary sensor

FitBit devices lack a Secure Enclave and cannot generate a `biometricCommitment`.
FitBit is therefore used as a **secondary sensor** attached to a primary
iPhone, Android, or Huawei wallet:

```
FitBit device → FitBit Cloud → primary device → Mint → chain
```
The primary device holds the biometric identity and executes Mint.
FitBit supplies step and heart rate data via its API.

---

## Supply Audit

Available at any time from chain state:

```typescript
auditReport(state, population) → {
  activeSupply:        number   // Feet in active chain window
  dissolvedSupply:     number   // Feet dissolved with expired blocks
  lifetimeMinted:      number   // activeSupply + dissolvedSupply
  chainHeight:         number
  maxChainHeight:      number   // 4,320
  avgIssuancePerBlock: number
  populationCeiling:   number   // population × 8,000
  supplyRatio:         number   // activeSupply / populationCeiling
  giftBreakdown: {
    welcome:  number   // Feet gifted to newcomers
    tribute:  number   // Feet gifted to community
    payment:  number   // Feet gifted to service providers
    commons:  number   // Feet gifted to walkable infrastructure builders
  }
  generatedAt:         string   // ISO timestamp
}
```
The `giftBreakdown` makes the social fabric of the community auditable:
not just *how many* Feet circulated, but *in what relationships*.

The `populationCeiling` is the **constitutional ceiling** — the maximum possible
active supply for the given population. No authority can exceed it.

---

## Cryptographic Primitives

| Primitive | Algorithm | Library |
|---|---|---|
| Key generation | ECDSA P-256 | Web Crypto API |
| Transaction signing | ECDSA P-256 + SHA-256 | Web Crypto API |
| Block hashing | SHA-256 | Web Crypto API |
| Key storage | iOS Keychain | expo-secure-store |
| Nonce generation | CSPRNG (16 bytes) | `crypto.getRandomValues` |

Private keys are stored with `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
They are never serialised, never written to AsyncStorage, never leave the device.

---

## Wallet Address Derivation

```
address = "SDC_" + SHA-256(publicKeyJwk)[0..31].toUpperCase()
```
---

## Chain State Schema

```typescript
interface ChainState {
  chain:          Block[]
  dailyRecord:    { date: string; steps: number } | null
  walletAddress:  string
  publicKeyJwk:   JsonWebKey
  dissolvedFeet:  number
  redeemedNonces: string[]   // gift nonces already used
}
```
Persisted to `AsyncStorage` under key `stridecoin_state_v5`.
Private key lives exclusively in iOS Keychain — never in this object.
