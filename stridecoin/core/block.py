"""
StrideCoin - Block
------------------
Reference implementation (Python prototype).

SECURITY NOTE: This is a prototype for conceptual exploration only.
The hash function used here (SHA-256 via hashlib) is cryptographically
sound, but this implementation has NOT been independently audited.
Do not use to secure real funds or personal data.

For production use, see the TypeScript implementation in stridecoin-app/
which uses the Web Crypto API with ECDSA P-256 and iOS Secure Enclave.
"""

import hashlib
import json
import time
from dataclasses import dataclass, field
from typing import List


@dataclass
class Transaction:
    sender: str       # wallet address (or "MINT" for new issuance)
    receiver: str     # wallet address
    amount: float     # in Feet
    steps: int        # steps that generated this amount (0 for transfers)
    latitude: float   # transaction location (where this tx was created)
    longitude: float
    timestamp: float = field(default_factory=time.time)
    earn_lat: float = 0.0   # spatial anchor: original MINT latitude
    earn_lng: float = 0.0   # spatial anchor: original MINT longitude
    # For MINT: earn_lat/lng = latitude/longitude
    # For GIFT_RECEIVE: earn_lat/lng inherited from sender's MINT
    # Spatial decay always uses earn_lat/lng, not latitude/longitude

    def to_dict(self) -> dict:
        return {
            "sender":    self.sender,
            "receiver":  self.receiver,
            "amount":    self.amount,
            "steps":     self.steps,
            "latitude":  self.latitude,
            "longitude": self.longitude,
            "timestamp": self.timestamp,
            "earn_lat":  self.earn_lat,
            "earn_lng":  self.earn_lng,
        }

    @staticmethod
    def format_amount(amount: float) -> str:
        """Return human-readable Foot/Feet string."""
        if amount == 1:
            return "1 Foot"
        return f"{amount:,.1f} Feet"


@dataclass
class Block:
    index: int
    transactions: List[Transaction]
    previous_hash: str
    timestamp: float = field(default_factory=time.time)
    nonce: int = 0
    hash: str = field(init=False)

    def __post_init__(self):
        self.hash = self.compute_hash()

    def compute_hash(self) -> str:
        block_data = json.dumps({
            "index": self.index,
            "transactions": [t.to_dict() for t in self.transactions],
            "previous_hash": self.previous_hash,
            "timestamp": self.timestamp,
            "nonce": self.nonce,
        }, sort_keys=True)
        return hashlib.sha256(block_data.encode()).hexdigest()

    def total_feet(self) -> float:
        return sum(t.amount for t in self.transactions if t.sender == "MINT")

    def to_dict(self) -> dict:
        return {
            "index": self.index,
            "hash": self.hash,
            "previous_hash": self.previous_hash,
            "timestamp": self.timestamp,
            "transactions": [t.to_dict() for t in self.transactions],
            "total_feet_issued": self.total_feet(),
        }
