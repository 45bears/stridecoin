# 🦶 StrideCoin

> **"Earn foot to mouth and share."**

StrideCoin is a local, time-limited, biologically-anchored Basic Income protocol.
One step earns one Foot. No more is asked of you.

StrideCoin is conceived as a **complement to legal tender, not a replacement**.
It does not compete with national currencies. It is a second, smaller
circulatory system — for the walkable community — addressing what legal
tender, by its nature, does not.

---

## The Idea

Most currencies are created by institutions — governments, central banks, algorithms.
StrideCoin is created by **human bodies in motion**.

```
1 step  =  1 Foot
8,000 steps  =  8,000 Feet  (daily maximum, ≈ health-promoting walk)
```

The total supply of StrideCoin in any community cannot exceed:

```
population × 8,000 Feet per day
```

No legislature can raise this ceiling. It is set by human biology, not by law.

---

## Four Design Principles

### 1. Biological issuance
Feet are earned by walking — verified by HealthKit, Huawei Health Kit, Google Fit, or FitBit,
and confirmed by a four-layer human verification system:
gait signature analysis, GPS cross-validation, heart rate variability binding,
and device attestation. Autonomous robots cannot earn Feet.

### 2. Rolling blockchain
StrideCoin's chain has a fixed maximum height. When a new block is added beyond the limit,
the oldest block disappears and its unspent Feet dissolve.
Feet are for circulation, not accumulation. Use them or lose them.

### 3. Geographic constraint — two layers

**Earning**: Steps are verified inside the community's geo-fence.
Feet cannot be minted outside it.
The geo-fence is defined by the community operating the node —
it may correspond to a single municipality, part of one,
or span across several, depending on where the community lives.

**Spending**: Each Foot is anchored to the GPS point where it was earned.
Value decays linearly with distance from that point — reaching zero at 12.8 km.
Administrative boundaries do not limit spending; walking distance does.
A community that straddles an administrative boundary is still one community.

### 4. Insider and Outsider

Membership is not declared. It is walked into existence.

An **Outsider** holds a wallet, gives and receives gifts, but cannot Mint.
An **Insider** has walked inside the community's fence for `initiationDays`
consecutive days (community-defined; recommended: 1,000 ≈ three years).
Only Insiders may Mint Feet.

An Insider who stops walking will, after `initiationDays` days of absence,
revert to Outsider — their Feet dissolving with the rolling chain,
their membership weathering away. A person who has died or departed
does not remain on the ledger indefinitely. What is not renewed, fades.

The period before the first Insider is the **death valley**:
no Feet are minted, but walking is recorded. On day 1,000,
the community comes alive — not by declaration, but by perseverance.

---

## "And Share" — Four Meanings of the Gift

Walking earns. Sharing circulates. But sharing is not a single act.

| | Recipient | Social act | Thinker |
|---|---|---|---|
| 🤝 **Welcome** | Newcomer | The community receives the arriving person | Graeber |
| 🏛 **Tribute** | Municipality | The lightest civic payment — voluntary, geo-locked | Platform theory |
| 🛒 **Payment** | Service provider | Local currency for local exchange | Gesell |
| 🌳 **Commons** | Anyone who makes walking worthwhile | Architects and city workers, equally residents tending a hedge or a window box | Gehl |

Every gift is signed, geo-locked, one-time use, and expires with the rolling chain.
No cap on amount — a full day's earnings may be gifted to those who cannot walk.
Every gift type is recorded on-chain and visible in the monetary audit.

---

## Philosophical Foundation

> *"The freedom to move away and the assurance of being welcomed elsewhere —  
> these two together are what make exit a real possibility."*  
> — David Graeber & David Wengrow, *The Dawn of Everything* (2021)

**Earn foot to mouth** restores the material floor that makes exit possible:
walk in any participating community — no credential required.
Earning Feet begins once initiation (community-defined, e.g. 1,000 days) is complete;
until then, the newcomer can give and receive gifts.

**And share** — the Gift function — restores the welcome:
existing holders can transfer earned Feet to a newcomer,
completing the ancient circuit of hospitality.

StrideCoin also operationalizes the minimum civic commitment
that platform theory identifies as the precondition for a functioning democratic platform:
*show up, be present, inhabit the shared space.*

---

## Repository Structure

```
stridecoin/               ← Python prototype (reference implementation)
│  core/
│    block.py           Block & Transaction data structures
│    blockchain.py      Rolling blockchain engine
│    geofence.py        Geographic constraint logic
│  wallet/
│    wallet.py          Key management
│  tests/
│    test_blockchain.py Unit tests (7 scenarios)
│  demo.py              CLI demo
│
stridecoin-app/           ← React Native / Expo (iPhone)
│  src/core/
│    blockchain.ts      Rolling blockchain (TypeScript)
│    crypto.ts          ECDSA P-256, SHA-256, gift token signing
│    humanVerifier.ts   4-layer human vs robot detection
│  src/hooks/
│    useStrideCoin.ts     HealthKit + GPS + minting hook
│  src/screens/
│    WalletScreen.tsx   Balance, steps, daily progress
│    GiftScreen.tsx     Send & receive gifts via QR
│    AuditScreen.tsx    Monetary supply audit
│  app/                 Expo Router entry points
│
docs/
│  WHITEPAPER.md        Full conceptual paper
│  SECURITY.md          Human verification architecture
│  PROTOCOL.md          Technical specification
│  PHILOSOPHY.md        Graeber · platform theory · biological money
```
---

## Quickstart — Python prototype

```bash
git clone https://github.com/YOUR_USERNAME/stridecoin.git
cd stridecoin
pip install -r requirements.txt
python demo.py
```
## Quickstart — iPhone app

```bash
cd stridecoin-app
npm install
npx expo start
# Scan QR code with Expo Go (free on App Store)
```
---

## Status

🚧 **Working prototype — open for contributors and community pilot partners**

| Component | Status |
|---|---|
| **Core — Python prototype** | |
| Rolling blockchain (30-day window) | ✅ Complete + tested |
| Spatial decay D-model (earn-point anchored) | ✅ Complete + tested |
| earn_point inheritance through gifts/transfers | ✅ Complete + tested |
| Insider/Outsider distinction + WalkProof initiation | ✅ Complete + tested |
| **Core — TypeScript (iOS app)** | |
| Rolling blockchain | ✅ Complete |
| ECDSA P-256 transaction signing | ✅ Complete |
| Gift tokens (signed, geo-locked, time-limited) | ✅ Complete |
| Gift semantics (Welcome/Tribute/Payment/Commons) | ✅ Complete |
| Supply audit functions | ✅ Complete |
| **Human verification (L1–L4)** | |
| Gait signature analysis (L1) | ✅ Complete |
| GPS × step cross-validation (L2) | ✅ Complete |
| Heart rate variability binding (L3) | ✅ Complete |
| iOS App Attest (L4) | 🔧 Stub (EAS build + entitlement required) |
| **Biometric identity** | |
| Device-binding (one biometric, one active device) | ✅ Complete |
| **Step providers** | |
| HealthKit (Apple) | ✅ Complete |
| Huawei Health Kit (HMS) | 🔧 Stub (Huawei Developer Account required) |
| Google Fit / Health Connect (Android) | 🔧 Architecture complete (Android build required) |
| FitBit | 🔧 Architecture complete (OAuth credentials required) |
| Garmin Connect IQ | 📋 Not yet implemented |
| **Mobile UI** | |
| Wallet screen | ✅ Complete |
| Gift QR send/receive screen | ✅ Complete |
| Monetary audit screen | ✅ Complete |
| **Infrastructure** | |
| Community node server | 📋 Planned |
| Android build configuration | 📋 Planned |

---

## Authorship and Call for Collaboration

This protocol was conceived by a non-programmer advocate of the underlying ideas.
The code, documentation, and architecture in this repository were developed
collaboratively with Claude Sonnet 4.6 (Anthropic) through an extended design dialogue.

The author is an advocate, not an engineer.
The concepts are deeply considered; the implementation is a beginning.

**Social implementation will require:**
- Cryptographers to audit the security model
- Mobile engineers to harden the iOS/Android implementation
- Economists to stress-test the demurrage and spatial decay design
- Legal experts to navigate jurisdiction-specific regulatory questions
- Urban designers and community organisers to pilot the protocol in real places
- Disability rights advocates to address the equity limitations
- Many others whose expertise this author does not possess

This repository is offered as a working prototype and a design proposal —
not as production-ready software.
It is, as the whitepaper says, not a prescription but a wish.

If any part of this resonates with you, please open an issue or reach out.
The protocol needs more minds than one.

---

## Known Limitations

StrideCoin is an experimental prototype. Before deploying or building on this code, read:

- **[DISCLAIMER.md](DISCLAIMER.md)** — legal status, jurisdictional notice, privacy, security
- **[LIMITATIONS.md](LIMITATIONS.md)** — technical gaps, equity issues, design tensions

The most important limitation: **walking is not universal**. The current design structurally excludes people who cannot walk. The Gift/Welcome function is a partial mitigation, not a solution. See `LIMITATIONS.md §Design Tensions` for detail.

---

## Licence

MIT — free to walk with.

---

> *StrideCoin is not a prescription but a wish — to communities —  
> that money might recover its body,  
> and that a world crystallised into private rooms and curated realities  
> might yet dissolve, again, into encounter.*
