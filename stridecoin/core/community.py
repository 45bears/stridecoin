"""
StrideCoin — Community Membership (Python prototype)
=====================================================
Insider/Outsider distinction and initiation protocol.

Outsider (biometric-registered wallet):
  - Can hold a wallet
  - Can receive Welcome and all 4 gift types
  - Can send all 4 gift types (including Welcome)
  - Cannot Mint

Insider (completed initiation):
  - All of the above
  - Can Mint Feet
  - Can send Welcome gifts

Initiation:
  Walk inside the community's geo-fence for `initiation_days` consecutive days.
  At least 1 step must be recorded each day.
  Missing a day resets the streak to zero.
  The number of days is set by each community (recommended default: 1,000).

The "death valley":
  For the first `initiation_days` of a community's existence,
  no one is an Insider. No Feet are minted. No Welcome gifts are sent.
  On the day the first person completes initiation, the community comes alive.
"""

import json
import time
import hashlib
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import List, Optional

from core.geofence import GeoFence


# ─── Community Configuration ──────────────────────────────────────────────────

@dataclass
class CommunityConfig:
    id:               str
    name:             str
    fence:            GeoFence
    initiation_days:  int = 1_000  # community-defined; default: 1,000


# ─── Walk Proof ───────────────────────────────────────────────────────────────

@dataclass
class WalkProof:
    """
    A lightweight signed record: "On this date, I walked at this location."
    Not a Mint — no Feet are created.
    Stored separately from the main chain (not subject to rolling expiry).
    """
    date:          str    # YYYY-MM-DD
    wallet_address: str
    community_id:  str
    latitude:      float
    longitude:     float
    has_walked:    bool   # True = at least 1 step recorded
    timestamp:     float = field(default_factory=time.time)
    signature:     str = ""

    def to_dict(self) -> dict:
        return {
            "date":           self.date,
            "wallet_address": self.wallet_address,
            "community_id":   self.community_id,
            "latitude":       self.latitude,
            "longitude":      self.longitude,
            "has_walked":     self.has_walked,
            "timestamp":      self.timestamp,
        }

    def compute_signature(self) -> str:
        """Simplified signature for prototype (not ECDSA)."""
        body = json.dumps(self.to_dict(), sort_keys=True)
        return hashlib.sha256(body.encode()).hexdigest()


def create_walk_proof(
    wallet_address: str,
    community: CommunityConfig,
    lat: float,
    lng: float,
) -> Optional[WalkProof]:
    """Create a WalkProof if the location is inside the community fence."""
    if not community.fence.contains(lat, lng):
        return None

    today = date.today().isoformat()
    proof = WalkProof(
        date=today,
        wallet_address=wallet_address,
        community_id=community.id,
        latitude=lat,
        longitude=lng,
        has_walked=True,
    )
    proof.signature = proof.compute_signature()
    return proof


# ─── Insider Status ───────────────────────────────────────────────────────────

@dataclass
class InsiderStatus:
    is_insider:       bool
    consecutive_days: int
    initiation_days:  int
    remaining_days:   int
    since:            Optional[str] = None  # YYYY-MM-DD when initiation completed


def compute_insider_status(
    walk_proofs: List[WalkProof],
    config: CommunityConfig,
) -> InsiderStatus:
    """
    Compute Insider status from WalkProofs already filtered to the rolling window.

    WalkProofStore returns only proofs within the last initiation_days days.
    This simplifies the logic to two phases:

    Phase 1 — scan for Insider achievement:
      Count consecutive streaks. Once streak >= initiation_days -> is_insider.
      Within the rolling window, gap > initiation_days cannot occur
      (such proofs are pruned), so no mid-loop reversion check is needed.
      Displayed streak resets to 1 on any gap > 1, but is_insider stays.

    Phase 2 — check inactivity up to today:
      days_since_last_walk >= initiation_days -> revert to Outsider.

    Symmetry:
      initiation_days consecutive days to enter.
      initiation_days days of absence to leave.
      What is not renewed, fades.
    """
    relevant_dates = sorted(set(
        p.date for p in walk_proofs
        if p.community_id == config.id and p.has_walked
    ))
    initiation_days = config.initiation_days

    # No proofs in window -> all aged out -> Outsider
    if not relevant_dates:
        return InsiderStatus(
            is_insider=False, consecutive_days=0,
            initiation_days=initiation_days, remaining_days=initiation_days,
        )

    is_insider = False
    streak = 0
    since: Optional[str] = None
    prev_date: Optional[date] = None

    # ── Phase 1: scan ─────────────────────────────────────────────────────────
    for d_str in relevant_dates:
        d = date.fromisoformat(d_str)
        gap = (d - prev_date).days if prev_date is not None else None

        if not is_insider:
            streak = streak + 1 if gap == 1 else 1
            if streak >= initiation_days:
                is_insider = True
                since = d_str
                streak = 0  # displayed streak restarts after Insider achieved
        else:
            # Insider: displayed streak resets on any gap > 1
            streak = streak + 1 if gap == 1 else 1

        prev_date = d

    # ── Phase 2: inactivity up to today ───────────────────────────────────────
    today = date.today()
    days_since_last = (today - prev_date).days

    if is_insider:
        if days_since_last >= initiation_days:
            is_insider = False
            since = None
            streak = 0
    else:
        if days_since_last >= 2:
            streak = 0  # streak must end today or yesterday

    return InsiderStatus(
        is_insider=is_insider,
        consecutive_days=streak,
        initiation_days=initiation_days,
        remaining_days=0 if is_insider else max(0, initiation_days - streak),
        since=since,
    )


# ─── Walk Proof Store (in-memory for prototype) ───────────────────────────────

class WalkProofStore:
    """
    Stores WalkProofs in a rolling window of initiation_days days.
    Proofs older than initiation_days days are pruned automatically.

    This mirrors the protocol's symmetry:
      initiation_days consecutive days to become Insider.
      initiation_days days of absence to revert to Outsider.
    After reverting, all WalkProofs age out of the window.
    What is not renewed, fades.
    """

    def __init__(self, initiation_days: int = 1_000):
        self._proofs: List[WalkProof] = []
        self._initiation_days = initiation_days

    def _cutoff(self) -> str:
        return (date.today() - timedelta(days=self._initiation_days)).isoformat()

    def _prune(self):
        cutoff = self._cutoff()
        self._proofs = [p for p in self._proofs if p.date >= cutoff]

    def record(self, proof: WalkProof) -> bool:
        """Add a proof, deduplicated by (wallet_address, date), then prune."""
        exists = any(
            p.wallet_address == proof.wallet_address and p.date == proof.date
            for p in self._proofs
        )
        if not exists:
            self._proofs.append(proof)
        self._prune()
        return not exists

    def get_for_wallet(self, wallet_address: str) -> List[WalkProof]:
        self._prune()
        return [p for p in self._proofs if p.wallet_address == wallet_address]

    def get_for_community(self, community_id: str) -> List[WalkProof]:
        self._prune()
        return [p for p in self._proofs if p.community_id == community_id]
