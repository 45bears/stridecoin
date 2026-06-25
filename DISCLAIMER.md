# Disclaimer

## Experimental Prototype

StrideCoin is a research prototype and conceptual proposal.
It is not a finished product, a regulated financial instrument, or a legal tender.
Nothing in this repository constitutes financial, legal, or investment advice.

---

## Not a Currency

StrideCoin is an experimental protocol for exploring the relationship between
human physical activity, local economic circulation, and civic commitment.
It is not designed to replace any existing currency, and it does not claim
the legal status of money, electronic money, or a payment service
under any jurisdiction.

Depending on your jurisdiction, implementing, operating, or participating in
a StrideCoin network may require regulatory approval, licensing, or legal review.
**Consult a qualified legal adviser before deploying any part of this system.**

---

## Jurisdictional Notice

The legal status of token-based systems varies significantly by country.
The following areas of law may apply, depending on implementation:

- **Japan**: Fund Settlement Act (資金決済法), Payment Services Act
- **United States**: FinCEN Money Services Business regulations, SEC securities law, CFTC commodity regulations, state money transmission laws
- **European Union**: Markets in Crypto-Assets Regulation (MiCA), GDPR, Payment Services Directive (PSD2)
- **Other jurisdictions**: Consult local central bank and financial regulatory guidance

The authors make no representation that StrideCoin is compliant with any of the above.

---

## Privacy

StrideCoin transactions contain GPS coordinates, step counts, and timestamps.
In any real deployment, this data constitutes personal data under most privacy
regulations, including the EU General Data Protection Regulation (GDPR).

StrideCoin's rolling chain dissolves records after approximately 30 days,
which partially mitigates immutability concerns. However, within the active
window, records cannot be selectively deleted on request — which remains in
tension with the right to erasure ("right to be forgotten") under GDPR
Article 17. Automatic dissolution after 30 days does not satisfy the
requirement for deletion on demand.
This tension is unresolved in the current design and must be addressed
before any deployment involving EU residents.

HealthKit data (heart rate, HRV, step count) is subject to additional
protections under Apple's developer agreements and applicable health data law.

---

## Security

The cryptographic implementation in this repository is a prototype.
It has not been audited by an independent security researcher.
**Do not use this code to secure real funds or real personal data.**

Known limitations include:

- iOS App Attest (Layer 4 human verification) is a stub implementation
- The community node server is not implemented
- Multi-node consensus is not implemented
- The rolling blockchain has no fork resolution mechanism

---

## No Warranty

This software is provided "as is", without warranty of any kind.
See the [MIT Licence](../LICENCE) for the full terms.

---

## Intended Use

This repository is intended for:

- Academic research and discussion
- Conceptual exploration of biological basic income
- Prototyping and proof-of-concept development
- Engagement with community partners interested in piloting
  (municipalities, neighbourhood associations, merchants' guilds,
  shopping districts, cooperatives, philanthropists, or any group
  that forms and sustains a walking community)

It is **not** intended for:

- Production deployment without legal review
- Handling real monetary value without regulatory approval
- Collection or storage of personal health data without consent frameworks
