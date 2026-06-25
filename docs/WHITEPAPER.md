# StrideCoin: Earn Foot to Mouth and Share

### A Protocol for Biological Basic Income

*Working Paper — June 2026*

---

> *"The freedom to move away and the assurance of being welcomed elsewhere —  
> these two together are what make exit a real possibility,  
> rather than a logical abstraction."*  
> — David Graeber & David Wengrow, *The Dawn of Everything* (2021)

> *"Commitment to the platform is commitment to survival."*  
> — a principle of democratic platform theory

---

## A Note on Authorship

This paper was written by a non-programmer advocate of the ideas described here,
in collaboration with Claude Sonnet 4.6 (Anthropic).
The concepts are the author's own; the articulation and implementation
emerged through dialogue with the model over many sessions.

The author makes no claim to technical authority.
The security model, the cryptographic implementation, and the economic design
are proposals, not proofs. They require review by people with expertise
the author does not possess.

Social implementation of StrideCoin will require collaboration across
cryptography, mobile engineering, economics, law, urban design,
disability advocacy, and community organising.

This paper is an invitation to that collaboration.

The intellectual debts in this paper — to Silvio Gesell, Jan Gehl,
David Graeber and David Wengrow, and theorists of democratic platforms —
are real, but they are debts as understood by a non-specialist.
The author has drawn on these thinkers as an advocate, not as a scholar.
Where the engagement with their ideas is incomplete, selective, or mistaken,
the responsibility is entirely the author's own.

---

## Abstract

StrideCoin is a local, time-limited, biologically-anchored currency in which one step equals one Foot, and no individual may earn more than 8,000 Feet per day. Issued exclusively through verified pedestrian activity and extinguished automatically as blocks roll off a height-limited chain, StrideCoin resolves three tensions that have blocked the adoption of Universal Basic Income: the arbitrariness of state money creation, the absence of a minimum civic commitment, and the impossibility of genuine exit in a labour-dominated economy.

This paper argues that "earn foot to mouth and share" is simultaneously:

1. A constitutional constraint on monetary policy anchored in human biology rather than legislation
2. The minimum viable form of commitment to a democratic platform — the principle that a platform survives only if its members are present within it
3. The material precondition for the "freedom to leave and be received elsewhere" that David Graeber and David Wengrow identify as the original foundation of human liberty in *The Dawn of Everything*

The Gift function — whereby earned Feet may be transferred to another person within the same geographic fence — is not a secondary feature. It is the mechanism by which the receiving community signals welcome to the arriving individual, completing the Graeberean circuit of exit and acceptance.

StrideCoin is conceived as a complement to legal tender, not a replacement for it. It does not propose to abolish, compete with, or destabilise national currencies. It occupies a narrow niche that legal tender does not: a medium of exchange whose issuance is tied to bodily presence, whose circulation is enforced by design, and whose geographic scope is the walkable community. Wages, taxes, savings, and international trade remain the domain of legal tender. StrideCoin is additive — a second, smaller circulatory system layered onto the existing one, addressing needs that legal tender, by its nature, does not.

---

## I. The Problem: Three Failures at Once

### 1.1 The Arbitrariness of State Money

Every major currency in circulation today is created at the discretion of a central authority. The Federal Reserve may expand the money supply without reference to any physical or biological constraint. The result is a monetary system that is, in principle, infinitely inflatable — one in which the quantity of money reflects political will rather than human activity.

Bitcoin addressed this by replacing political will with an algorithm: 21 million coins, full stop. But the algorithm is arbitrary in a different sense — it reflects no human act. A coin is mined by a machine solving a meaningless puzzle. The currency is scarce, but its scarcity is disconnected from the lives of the people who use it.

StrideCoin proposes a third path. Its ceiling is neither political nor algorithmic. It is biological.

StrideCoin borrows the data structure of a blockchain — an append-only chain of signed, hash-linked blocks — but not its consensus mechanism. There is no mining, no proof of work, no computational puzzle. A block is created when a person walks. The "work" is a human body in motion, verified by biometric sensors, not by electricity consumed by a machine.

> Maximum daily supply = population × 8,000 Feet.  
> No legislature can raise this ceiling. No central bank can print a single additional Foot.  
> The constraint is the human body in motion.

### 1.2 The Missing Commitment

Universal Basic Income, as conventionally proposed, is a transfer payment: the state gives money to individuals without condition. This makes it vulnerable to the oldest objection in political economy: why should the community support those who contribute nothing to it?

The objection is not, at its core, about work. It is about commitment. The principle that commitment to the platform is commitment to survival points to something deeper than employment. A platform — whether a democratic state, a city, or a community — requires that its members be present, legible, and engaged. Without that minimum, the platform cannot sustain itself.

StrideCoin defines the minimum. Walking within one's community is the smallest possible act of civic presence. It requires no skill, no credential, no prior relationship. It requires only that one be there, moving, in the shared space.

> Walking is not a metaphor for commitment. It is commitment —  
> the body's declaration that it inhabits this place, today.

### 1.3 The Impossibility of Exit

In *The Dawn of Everything*, Graeber and Wengrow argue that freedom, as historically practiced by pre-state societies, rested on two pillars: the ability to leave, and the assurance of being received elsewhere. Both were necessary. The right to leave without anywhere to go is not freedom; it is expulsion.

Modern labour economies have destroyed both pillars. One cannot leave — because survival requires participation in the wage market, which in turn requires credentials, credit history, and references that are lost upon departure. And one cannot be received — because new communities have no mechanism for welcoming strangers who arrive without capital.

The result is what we might call **structured immobility**: the theoretical freedom to go anywhere, combined with the practical impossibility of going anywhere at all.

---

## II. The Protocol

### 2.1 Core Design

StrideCoin operates on six interlocking principles:

**Biological issuance.** One step earns one Foot. The maximum daily earning is 8,000 Feet per person. Steps are verified via HealthKit (iOS), Huawei Health Kit / HMS (Huawei and Honour devices), Google Fit / Health Connect (Android), or FitBit (cloud API). All four providers are treated as equivalent for issuance purposes. No other mechanism can issue Feet.

**Rolling blockchain.** Unlike conventional blockchains that accumulate indefinitely, StrideCoin's chain has a fixed maximum height. When a new block is added beyond the limit, the oldest block is removed and its unspent Feet dissolve. This enforces the time-limited nature of the currency: Feet are for use, not storage.

**Spatial decay.** Each Foot is anchored to the GPS coordinates where it was earned — not to a municipal boundary. Within 6.4 km of the earn point (one day's walk: 8,000 steps ≈ 4 miles), the Foot retains its full value. Beyond 6.4 km, value decays linearly — 1 Foot lost for every 80 cm — reaching zero at 12.8 km. A community that straddles a municipal boundary is still one community; what matters is whether people can walk to it.

This design is anchored in the Talianki settlement (c. 3800 BCE, Ukraine), cited by Graeber and Wengrow in *The Dawn of Everything* as evidence of large-scale non-hierarchical community organisation. Talianki's diameter of 1.5–2 km sits well within the full-value zone. StrideCoin's natural unit of circulation is the walking community, not the administrative boundary.

**Biometric identity.** One biometric (fingerprint or face) maps to one active
wallet per community node. When a user switches to a new device, the previous wallet's
Mint privilege is immediately revoked and its balance dissolves naturally over 30 days
via the rolling chain. No central database. No registration office. This is the LINE
model applied to basic income: the same device-switching UX that billions of people
already understand.

**Insider and Outsider.** StrideCoin distinguishes two membership states.
An Outsider holds a wallet and may give and receive gifts, but cannot Mint.
An Insider has completed the community's initiation — walking inside the
community's geo-fence for a consecutive number of days set by the community
(recommended: 1,000 days, approximately three years: *"石の上にも三年"* — three years on a rock).
Only Insiders may Mint Feet.
An Insider remains Insider as long as they have walked within the last `initiationDays`.
After that long an absence, membership fades — the wallet dissolving with
the rolling chain, the record weathering away.

This has a second purpose beyond perseverance. A person who has died,
or departed to another community, or simply stopped returning —
their wallet should not remain on the ledger indefinitely,
occupying space like a vacant house in a city.
The rolling window ensures that absence, long enough, becomes departure.
The community is constituted, at every moment, by those who are present.
What is not renewed, fades.

The "death valley" between a community's founding and its first Insider
is not a flaw. It is the protocol's way of saying: a community is not
declared into existence. It is walked into existence.

**Cryptographic integrity.** Every transaction is signed with ECDSA P-256. Private keys live exclusively in the iOS Secure Enclave (Keychain). Block hashes use SHA-256. Gift tokens carry one-time nonces that prevent replay. The supply is publicly auditable; the supply ceiling is publicly verifiable.

### 2.2 The Gift Function — Four Meanings of "And Share"

Any holder of Feet may create a signed gift token — up to their full spendable balance at the gift location — that can be redeemed by scanning a QR code. The recipient must be within walking distance of the earn point. The token expires with the rolling chain. Each token carries a unique nonce that prevents double redemption.

But "share" is not a single act. The protocol encodes four semantically distinct forms of giving, each corresponding to a different social relationship:

| Type | Recipient | Social act | Thinker |
|---|---|---|---|
| **Welcome** | Newcomer | The community receives the arriving person | Graeber |
| **Tribute** | Municipality | The lightest possible civic payment | Platform theory |
| **Payment** | Service provider | Local currency for local exchange | Gesell |
| **Commons** | Infrastructure builders | Value returned to those who make walking possible | Gehl |

**Welcome** is the protocol's implementation of Graeber's "assurance of being received." A new arrival cannot Mint until initiation is complete, but they can receive a Welcome gift the moment they arrive — the community saying, in material terms: *you belong here, even before you have earned anything.*

**Tribute** is the voluntary civic payment — the lightest possible form of the commitment that platform theory identifies as the precondition for a functioning democratic community. It is not a tax in the coercive sense. It is a gift from walker to community, from the person who earned by inhabiting the space to the institution that maintains it. Any community that runs a StrideCoin node can receive Tribute directly into its wallet —
whether that community is a municipality, a neighbourhood association,
a merchants' guild, a cooperative, or a philanthropic foundation.
The protocol does not privilege administrative bodies over self-organising ones.

How communities use Tribute — whether as a funding mechanism, a symbolic gesture,
or something else entirely — is a governance decision left to each community.
The protocol defines the act of giving, not the purpose to which it is put.

**Payment** is local economic circulation — and the most direct heir of Silvio Gesell's theory of demurrage. Gesell argued in *The Natural Economic Order* (1906) that money should decay like a physical commodity: a currency that loses value over time cannot be hoarded, and must circulate. StrideCoin's rolling blockchain is demurrage by design. Feet that are not spent dissolve when their block rolls off the chain. The merchant who accepts Feet for a meal, a haircut, or a bus ride participates in a closed economic loop that cannot be captured by external financial systems. The geographic constraint is not a limitation — it is the design.

**Commons** closes the loop that Jan Gehl identified but economics left open. Gehl's *Life Between Buildings* argues that the quality of urban life is measured by the degree to which public space invites human presence and movement. StrideCoin creates a direct financial incentive for that presence — but the Commons gift goes further. It returns a portion of what was earned *by walking* to whoever made that walking worthwhile: the architect who designed the street, the city worker who repaired it, and equally the resident who tends a hedge, plants flowers in a window box, or sweeps the pavement in front of their home. Gehl's "life between buildings" is built as much by small, unrecognised acts of care as by professional design. The walker acknowledges: this street existed before I walked it, and someone — anyone — made it worth walking.

There is no cap on individual gift amounts. A person who cannot walk may receive their neighbour's full daily earnings. The spatial anchor — the earn point — is inherited regardless of amount, so the geographic constraint remains intact. StrideCoin is not a savings vehicle; it is a medium of circulation. The rolling chain ensures that ungifted Feet dissolve whether or not a cap exists.

### 2.3 Supply Auditability

The protocol exposes a complete monetary audit at any time:

- **Active supply**: Feet currently in circulation within the rolling chain window
- **Dissolved supply**: Feet that expired when blocks rolled off
- **Lifetime minted**: the sum of all Feet ever issued
- **Population ceiling**: the hard biological maximum for the current population
- **Supply ratio**: active supply as a fraction of the biological ceiling

These figures are derived entirely from on-chain data. They cannot be manipulated by any authority. They can be verified by any citizen with access to the chain.

### 2.4 Human Verification

StrideCoin's biological anchor depends on one guarantee: only human bodies earn Feet. The protocol enforces this across four layers:

| Layer | Attack | Defence |
|---|---|---|
| L1 | Mechanical sensor spoofing | Gait signature analysis (CV of inter-step intervals) |
| L2 | API data injection | GPS × step cadence cross-validation |
| L3 | Autonomous walking robot | Heart rate variability (HRV) + HR-cadence coupling |
| L4 | Robot with human wristband | iOS App Attest + one-device-one-wallet binding |

The honest limit: defeating all four layers simultaneously requires building a device that is, in every measurable way, indistinguishable from a walking human. At that point, the question "is it human?" loses its meaning — and the protocol has already succeeded in its design intent.

---

## III. Three Connections

### 3.1 Commitment to the Platform

The survival of democratic institutions depends on the willingness of citizens to commit to them — not abstractly, but operationally. States, however imperfect, are the necessary containers of democratic life.

StrideCoin operationalizes this commitment at the lowest possible threshold. Walking within one's community is not a heroic act. It is, deliberately, a mundane one. The protocol asks only that members be physically present in the shared space that constitutes the platform — and rewards that presence with the means of basic subsistence — food, clothing, shelter, utilities, and communications.

The geography of the StrideCoin fence is the geography of the democratic platform. To earn Feet is to be in the community, moving through it, using it, sustaining it by one's physical presence.

> StrideCoin makes the minimum viable commitment legible, measurable, and rewarded.  
> It is the platform's way of saying: show up, and the basics of life will be within reach.

### 3.2 Graeber: Exit and Acceptance

Graeber and Wengrow's analysis of pre-state freedom identifies a paradox that modern political theory has largely ignored: exit is only meaningful if arrival is possible. The freedom to leave is inseparable from the freedom to be received.

StrideCoin restores both conditions.

**Exit** is restored by the biological floor of basic living. If Feet can be earned in any participating community simply by walking, then geographic mobility is no longer blocked by the threat of destitution. One can leave — and, without credential, without capital, without a letter of introduction, begin walking toward initiation and, in the meantime, participate through gifts received from those already inside.

**Acceptance** is restored by the Gift function — across four distinct social acts that together constitute a complete grammar of giving:

- **Welcome**: the arriving stranger receives a material floor. The community signals, in Feet: *you belong here.*
- **Tribute**: the walker acknowledges the community that made the walking possible — the lightest civic payment, voluntary, geo-locked, time-limited.
- **Payment**: the merchant who serves the walker participates in a closed local economy. Feet earned here, spent here, dissolved here.
- **Commons**: anyone whose care made the street worth walking — architect, city worker, or resident tending a garden — receives value from the walking itself: Gehl's *Life Between Buildings* made financially operative.

Each of these acts was present in the communities Graeber and Wengrow studied. StrideCoin does not invent them. It makes them cryptographically legible.

> The Gift function is the protocol's implementation of hospitality —
> not as sentiment, but as cryptographically verified, geographically bounded,
> time-limited transfer of earned value.
> Four types of gift. One protocol. The complete grammar of a community.

### 3.3 The Structural Unity

These two connections are not parallel arguments for StrideCoin. They are the same argument.

The platform commitment principle and Graeber's exit-and-acceptance are mirror images of a single insight: that a community is constituted by the willingness of its members to be present for one another. Commitment is what makes the platform real. Acceptance is what makes exit safe. Both require that presence be materially rewarded, and that the reward be transferable.

StrideCoin is the smallest possible system that satisfies both requirements simultaneously.

> Earn foot to mouth: the body's commitment to the platform earns the means of survival.  
> And share: the community's gift to the newcomer makes arrival possible.

---

## IV. Implications

### 4.1 For Monetary Policy

StrideCoin demonstrates that it is possible to construct a currency whose supply ceiling is set by biology rather than by legislation or algorithm. The ceiling is not a rule that can be changed by a vote or a hash rate; it is a physical constraint imposed by the number of steps a human body can take in a day.

This is neither sound money nor MMT. It is a currency whose supply is elastic within a hard biological limit, self-correcting through dissolution, and immune to the political pressures that distort both fiat and algorithmic currencies.

The 8,000-step daily cap is grounded in epidemiological evidence (Paluch et al., *JAMA Network Open*, 2021) showing that 8,000 steps per day is associated with significantly reduced all-cause mortality. The monetary ceiling is simultaneously a public health recommendation. A society that runs StrideCoin at full capacity is a society in which every person walks the minimum required for good health, every day.

StrideCoin also extends Gesell's concept of *Freigeld* — free money freed from hoarding — from one axis to two. Conventional demurrage decays value over time. StrideCoin decays value over both time (30-day rolling chain) and space (linear decay beyond 6.4 km from the earn point). A Foot earned here, now, is worth less the further it travels — in either dimension. This is not a restriction. It is the natural behaviour of a currency constitutionally anchored in the body: a body earns in a place and a moment, and its money reflects that.

### 4.2 For Urban Design

Jan Gehl's concept of "life between buildings" holds that urban quality is measured by the degree to which public space invites human presence and movement. StrideCoin creates a direct financial incentive for exactly this presence — and the Commons gift type closes a further loop: cities that build walkable streets can receive direct compensation from those who walk them. The more walkable the city, the more Feet are earned, and the more that can be returned to those who made the walking possible.

### 4.3 For Basic Income

The standard objection to UBI is that it is unconditional. StrideCoin is conditional — but the condition is the most minimal conceivable: be here, move, be alive. It does not require employment. It does not require skill. It does not require a relationship with any institution. It requires only the body's presence in the shared space of the community.

This is not a weakening of the UBI vision. It is its purification. The income is universal because walking is universal. It is basic because it requires nothing beyond the basic fact of being human and mobile.

### 4.4 The Equity Limit: Walking Is Not Universal

This claim requires an honest qualification. Walking is not, in fact, universal. Wheelchair users, people with severe mobility impairments, the chronically ill, and others cannot earn Feet through the primary mechanism. StrideCoin, as currently designed, is more precisely a *pedestrian* basic income than a universal one.

The protocol addresses this partially through the **Welcome** gift type: community members can transfer earned Feet to those who cannot walk. But a discretionary gift is not a structural guarantee. It depends on the goodwill of existing Feet-holders, which cannot be assumed.

A complete equity solution would require one or more of the following:

- Alternative earning mechanisms for non-ambulatory users (other physical activity, caregiving, community participation)
- A minimum unconditional floor, independent of physical activity, funded by the community through mechanisms of its own choosing
- Formal co-design with disability rights organisations before any pilot deployment

The current implementation does not provide these. This is a known limitation, documented honestly in `LIMITATIONS.md`. The authors hold that a protocol which acknowledges its exclusions and invites their correction is more honest — and ultimately more useful — than one that claims universality it has not yet achieved.

The Gift function's Welcome type is not a solution. It is a placeholder that names the problem and keeps the door open for those who cannot yet walk through it.

---

## V. Conclusion

StrideCoin is not a cryptocurrency. It is a constitutional argument, expressed in footsteps.

It argues that the right relationship between the individual and the community is one in which presence is rewarded, commitment is minimal and measurable, and the freedom to leave is materially guaranteed by the freedom to arrive. It argues that money creation should be constrained not by political agreement or algorithmic fiat, but by the irreducible fact of human biological activity.

**Earn foot to mouth**: the body walks, and the body is fed.

**And share**: the fed body extends its earnings to the stranger who has just arrived, completing the ancient circuit of community — the circuit that Graeber and Wengrow found at the origin of human freedom, and that platform theory identifies at the heart of every community worth defending.

StrideCoin is, like UBI itself, constrained by the question of funding.
It is therefore not a prescription but a wish — to communities.

A wish that money might recover its body — its weight, its location, its moment.
A wish that a world crystallised into private rooms and curated realities
might yet dissolve, again, into encounter:
the stranger on the same street,
the neighbour whose steps made the same Feet,
the community that exists only because people walk through it.

The protocol is small. The wish is not.

---

> The minimum viable commitment between a person and their community is a walk.  
> The minimum viable act of welcome is a gift.  
> StrideCoin is the protocol that makes both legible.

---

## References

- Graeber, David & Wengrow, David. *The Dawn of Everything: A New History of Humanity*. Farrar, Straus and Giroux, 2021.
- Gehl, Jan. *Life Between Buildings: Using Public Space*. Island Press, 2011.
- On platform commitment and democratic survival: see Arendt, Hannah. *The Human Condition*. 1958; Habermas, Jürgen. *The Structural Transformation of the Public Sphere*. 1962.
- Gesell, Silvio. *The Natural Economic Order*. 1906.
- Paluch, Amanda E. et al. "Steps per Day and All-Cause Mortality in Adults." *JAMA Network Open* 4.9 (2021).
- Nakamoto, Satoshi. *Bitcoin: A Peer-to-Peer Electronic Cash System*. 2008.
