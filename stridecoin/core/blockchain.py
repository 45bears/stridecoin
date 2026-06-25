"""
StrideCoin - Rolling Blockchain (Reference Prototype)
------------------------------------------------------
SECURITY NOTE: Python prototype only. No ECDSA signing.
See stridecoin-app/src/core/blockchain.ts for the
production implementation with full cryptographic security.

Unlike traditional blockchains that grow forever,
StrideCoin uses a height-limited "rolling" chain.
When a new block exceeds MAX_CHAIN_HEIGHT,
the oldest block is removed — like a patent expiring.

"The tape will self-destruct in 24 hours."
"""

import time
from collections import deque
from typing import Optional, Dict

from core.block import Block, Transaction
from core.geofence import GeoFence


# ~30 days at 1 block per 10 minutes
MAX_CHAIN_HEIGHT = 4320  # 144 × 30 ≒ 30 days at 10 min/block

# Daily earning cap per wallet
# Daily earning cap — the biological ceiling.
# 8,000 steps = health-promoting daily walk (Paluch et al., JAMA Network Open, 2021).
# Mint requires biometric registration. Receiving gifts does not.
REGISTERED_DAILY_CAP = 8_000

# Steps-to-Feet ratio
STEPS_PER_FOOT = 1  # 1 step = 1 Foot

# Spatial decay constants (D-model)
# Each Foot is anchored to the GPS point where it was earned.
# Talianki settlement diameter ≈ 1.5–2 km; full-value radius = one day's walk (6.4 km)
SPEND_FULL_KM  = 6.4    # full value within this radius (km)
SPEND_ZERO_KM  = 12.8   # zero value beyond this radius (km)
DECAY_STEP_KM  = 0.0008 # 80 cm per 1 Foot lost (linear decay)


class StrideCoinChain:
    """
    The StrideCoin rolling blockchain.

    Key differences from standard blockchain:
    - Fixed maximum height (rolling window)
    - Geographic transaction validation
    - Daily issuance cap per wallet
    - Step-based minting only
    """

    def __init__(self, geofence: GeoFence, max_height: int = MAX_CHAIN_HEIGHT):
        self.geofence = geofence
        self.max_height = max_height
        self.chain: deque[Block] = deque()
        self.pending_transactions: list[Transaction] = []
        self.daily_steps: Dict[str, Dict] = {}  # wallet_address → {date, steps}

        # Genesis block
        self._add_genesis_block()

    # ─── Chain Basics ────────────────────────────────────────────────────────

    def _add_genesis_block(self):
        genesis = Block(
            index=0,
            transactions=[],
            previous_hash="0" * 64,
        )
        self.chain.append(genesis)

    @property
    def latest_block(self) -> Block:
        return self.chain[-1]

    @property
    def height(self) -> int:
        return len(self.chain)

    # ─── Rolling Logic ───────────────────────────────────────────────────────

    def _roll_if_needed(self):
        """Remove the oldest block when height exceeds the limit."""
        while len(self.chain) > self.max_height:
            expired = self.chain.popleft()
            print(f"  ⌛ Block #{expired.index} expired "
                  f"({Transaction.format_amount(expired.total_feet())} dissolved)")

    # ─── Step Validation ─────────────────────────────────────────────────────

    def _today(self) -> str:
        return time.strftime("%Y-%m-%d", time.localtime())

    def get_earned_today(self, wallet_address: str) -> int:
        record = self.daily_steps.get(wallet_address)
        if not record or record["date"] != self._today():
            return 0
        return record["steps"]

    def _record_steps(self, wallet_address: str, steps: int):
        today = self._today()
        record = self.daily_steps.get(wallet_address)
        if not record or record["date"] != today:
            self.daily_steps[wallet_address] = {"date": today, "steps": steps}
        else:
            record["steps"] += steps

    # ─── Minting ─────────────────────────────────────────────────────────────

    def mint_feet(
        self,
        wallet_address: str,
        steps: int,
        latitude: float,
        longitude: float,
    ) -> Optional[Transaction]:
        """
        Issue Feet to a wallet based on verified step count.
        Returns the transaction, or None if invalid.
        """

        # 1. Geographic check
        if not self.geofence.contains(latitude, longitude):
            print(f"  ✗ Outside geo-fence: ({latitude}, {longitude})")
            return None

        # 2. Steps must be positive
        if steps <= 0:
            print("  ✗ No steps to convert.")
            return None

        # 3. Daily cap
        earned_today = self.get_earned_today(wallet_address)
        # Insider status required to Mint Feet
        # is_insider is set by the caller after computing InsiderStatus (community.py)
        if not getattr(self, '_wallet_is_insider', {}).get(wallet_address, False):
            print(f"  ✗ Not an Insider: initiation not yet complete.")
            return None

        daily_cap = REGISTERED_DAILY_CAP
        remaining = daily_cap - earned_today
        if remaining <= 0:
            print(f"  ✗ Daily cap reached ({daily_cap} Feet).")
            return None

        # 4. Cap the steps if over limit
        steps = min(steps, remaining)
        feet = float(steps * STEPS_PER_FOOT)

        # 5. Create mint transaction
        tx = Transaction(
            sender="MINT",
            receiver=wallet_address,
            amount=feet,
            steps=steps,
            latitude=latitude,
            longitude=longitude,
        )
        self.pending_transactions.append(tx)
        self._record_steps(wallet_address, steps)

        print(f"  ✓ Minted {Transaction.format_amount(feet)} "
              f"for {wallet_address[:8]}… ({steps} steps)")
        return tx

    # ─── Transfer ────────────────────────────────────────────────────────────

    def transfer(
        self,
        sender: str,
        receiver: str,
        amount: float,
        latitude: float,
        longitude: float,
    ) -> Optional[Transaction]:
        """Transfer Feet between wallets within the geo-fence."""

        if not self.geofence.contains(latitude, longitude):
            print(f"  ✗ Transfer rejected: outside geo-fence.")
            return None

        balance = self.get_balance(sender)
        if balance < amount:
            print(f"  ✗ Insufficient Feet: has {Transaction.format_amount(balance)}, "
                  f"needs {Transaction.format_amount(amount)}")
            return None

        # Find the earnPoint of the Feet being transferred
        # (use the largest available MINT or GIFT_RECEIVE earnPoint)
        earn_lat, earn_lng = latitude, longitude
        best_spendable = 0.0
        for block in self.chain:
            for t in block.transactions:
                if t.receiver == sender and t.sender == "MINT":
                    sp = self.spendable_from_tx(t, latitude, longitude)
                    if sp > best_spendable:
                        best_spendable = sp
                        earn_lat = t.earn_lat if hasattr(t, 'earn_lat') and t.earn_lat != 0.0 else t.latitude
                        earn_lng = t.earn_lng if hasattr(t, 'earn_lng') and t.earn_lng != 0.0 else t.longitude

        tx = Transaction(
            sender=sender,
            receiver=receiver,
            amount=amount,
            steps=0,
            latitude=latitude,
            longitude=longitude,
            earn_lat=earn_lat,
            earn_lng=earn_lng,
        )
        self.pending_transactions.append(tx)
        print(f"  ✓ Transfer: {Transaction.format_amount(amount)} "
              f"{sender[:8]}… → {receiver[:8]}…")
        return tx

    # ─── Mining ──────────────────────────────────────────────────────────────

    def mine_pending(self) -> Block:
        """Bundle pending transactions into a new block."""
        block = Block(
            index=self.latest_block.index + 1,
            transactions=self.pending_transactions.copy(),
            previous_hash=self.latest_block.hash,
        )
        self.pending_transactions = []
        self.chain.append(block)
        self._roll_if_needed()

        print(f"  ⛏  Block #{block.index} mined | "
              f"Chain height: {self.height}/{self.max_height}")
        return block

    # ─── Balance ─────────────────────────────────────────────────────────────

    def spendable_from_tx(self, tx, spend_lat: float, spend_lng: float) -> float:
        """How much of a tx is spendable at the given location.

        Uses earn_lat/earn_lng as spatial anchor (earnPoint inheritance).
        Both MINT and GIFT_RECEIVE are handled.
        Gifting does not relocate the spatial anchor.
        """
        is_mint = tx.sender == "MINT"
        is_gift_receive = (hasattr(tx, 'earn_lat') and tx.earn_lat != 0.0
                           and tx.sender != "MINT")
        if not is_mint and not is_gift_receive:
            return 0.0

        # Use earnPoint as spatial anchor
        anchor_lat = tx.earn_lat if hasattr(tx, 'earn_lat') and tx.earn_lat != 0.0 else tx.latitude
        anchor_lng = tx.earn_lng if hasattr(tx, 'earn_lng') and tx.earn_lng != 0.0 else tx.longitude

        dist = self._haversine(anchor_lat, anchor_lng, spend_lat, spend_lng)
        if dist <= SPEND_FULL_KM:
            return tx.amount
        if dist >= SPEND_ZERO_KM:
            return 0.0
        decay = int((dist - SPEND_FULL_KM) / DECAY_STEP_KM)
        return max(0.0, tx.amount - decay)

    def _haversine(self, lat1, lng1, lat2, lng2) -> float:
        import math
        R = 6371
        dLat = math.radians(lat2 - lat1)
        dLng = math.radians(lng2 - lng1)
        a = (math.sin(dLat/2)**2 +
             math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
             math.sin(dLng/2)**2)
        return 2 * R * math.asin(math.sqrt(a))

    def get_spendable_balance(self, wallet_address: str, spend_lat: float, spend_lng: float) -> float:
        """Balance spendable at a given location (D-model, earnPoint inheritance).

        Both MINT and GIFT_RECEIVE use earn_lat/earn_lng as anchor.
        Gifting does not relocate the spatial anchor.
        """
        spendable = 0.0
        outflow = 0.0
        for block in self.chain:
            for tx in block.transactions:
                if tx.receiver == wallet_address:
                    val = self.spendable_from_tx(tx, spend_lat, spend_lng)
                    if val > 0:
                        spendable += val
                if tx.sender == wallet_address:
                    outflow += tx.amount
        return max(0.0, spendable - outflow)

    def set_insider(self, wallet_address: str, is_insider: bool):
        """Set Insider status for a wallet (called after computing InsiderStatus)."""
        if not hasattr(self, '_wallet_is_insider'):
            self._wallet_is_insider = {}
        self._wallet_is_insider[wallet_address] = is_insider

    def get_balance(self, wallet_address: str) -> float:
        """Calculate current balance by scanning the active chain."""
        balance = 0.0
        for block in self.chain:
            for tx in block.transactions:
                if tx.receiver == wallet_address:
                    balance += tx.amount
                if tx.sender == wallet_address:
                    balance -= tx.amount
        # Also include pending
        for tx in self.pending_transactions:
            if tx.receiver == wallet_address:
                balance += tx.amount
            if tx.sender == wallet_address:
                balance -= tx.amount
        return max(balance, 0.0)

    # ─── Validation ──────────────────────────────────────────────────────────

    def is_valid(self) -> bool:
        """Verify hash integrity across the active chain."""
        chain_list = list(self.chain)
        for i in range(1, len(chain_list)):
            current = chain_list[i]
            previous = chain_list[i - 1]
            if current.hash != current.compute_hash():
                return False
            if current.previous_hash != previous.hash:
                return False
        return True

    # ─── Display ─────────────────────────────────────────────────────────────

    def status(self):
        print(f"\n{'═'*50}")
        print(f"  StrideCoin Chain — {self.geofence.name}")
        print(f"  Height: {self.height}/{self.max_height} blocks")
        print(f"  Valid:  {self.is_valid()}")
        print(f"{'═'*50}\n")
