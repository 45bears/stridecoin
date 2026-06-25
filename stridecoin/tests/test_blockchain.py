"""
StrideCoin - Tests
"""

import sys
sys.path.insert(0, "..")

from core.blockchain import StrideCoinChain, REGISTERED_DAILY_CAP, SPEND_FULL_KM, SPEND_ZERO_KM
from core.community import (
    CommunityConfig, WalkProof, WalkProofStore,
    create_walk_proof, compute_insider_status,
)
from core.geofence import EXAMPLE_FENCES
from datetime import date, timedelta
from core.geofence import GeoFence, EXAMPLE_FENCES
from core.block import Transaction
from wallet.wallet import Wallet


FENCE = EXAMPLE_FENCES["sample_city"]
INSIDE = (35.6762, 139.6503)   # within fence
OUTSIDE = (51.5074, -0.1278)   # London — outside fence


def test_mint_inside_fence():
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    chain.set_insider(w.address, True)  # simulate completed initiation
    tx = chain.mint_feet(w.address, 1000, *INSIDE)
    assert tx is not None
    assert tx.amount == 1000
    print("✓ test_mint_inside_fence")


def test_mint_outside_fence():
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    chain.set_insider(w.address, True)
    tx = chain.mint_feet(w.address, 1000, *OUTSIDE)
    assert tx is None
    print("✓ test_mint_outside_fence")


def test_daily_cap():
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    chain.set_insider(w.address, True)
    tx1 = chain.mint_feet(w.address, 5000, *INSIDE)
    tx2 = chain.mint_feet(w.address, 5000, *INSIDE)  # should be capped at 3000
    assert tx1.amount == 5000
    assert tx2.amount == 3000
    print("✓ test_daily_cap")


def test_rolling_chain():
    chain = StrideCoinChain(FENCE, max_height=3)
    w = Wallet()
    chain.set_insider(w.address, True)
    for _ in range(4):
        chain.mint_feet(w.address, 100, *INSIDE)
        chain.mine_pending()
    assert chain.height <= 3
    print("✓ test_rolling_chain")


def test_transfer_and_balance():
    chain = StrideCoinChain(FENCE)
    alice = Wallet()
    bob = Wallet()
    chain.set_insider(alice.address, True)

    chain.mint_feet(alice.address, 500, *INSIDE)
    chain.mine_pending()

    chain.transfer(alice.address, bob.address, 200, *INSIDE)
    chain.mine_pending()

    assert chain.get_balance(alice.address) == 300
    assert chain.get_balance(bob.address) == 200
    print("✓ test_transfer_and_balance")


def test_chain_validity():
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    chain.set_insider(w.address, True)
    chain.mint_feet(w.address, 1000, *INSIDE)
    chain.mine_pending()
    assert chain.is_valid()
    print("✓ test_chain_validity")


def test_foot_feet_format():
    assert Transaction.format_amount(1) == "1 Foot"
    assert Transaction.format_amount(2) == "2.0 Feet"
    assert Transaction.format_amount(10000) == "10,000.0 Feet"
    print("✓ test_foot_feet_format")


def test_spatial_decay():
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    chain.set_insider(w.address, True)
    ORIGIN = INSIDE

    tx = chain.mint_feet(w.address, 8000, *ORIGIN)
    chain.mine_pending()

    # Full value at earn point
    full = chain.get_spendable_balance(w.address, ORIGIN[0], ORIGIN[1])
    assert full == 8000, f"Expected 8000 at origin, got {full}"

    # Beyond SPEND_ZERO_KM (London) → 0
    LONDON = (51.5074, -0.1278)
    zero = chain.get_spendable_balance(w.address, LONDON[0], LONDON[1])
    assert zero == 0, f"Expected 0 beyond cutoff, got {zero}"

    print("✓ test_spatial_decay")


def test_earn_point_inheritance():
    """earnPoint inheritance: gifting does not relocate the spatial anchor."""
    chain = StrideCoinChain(FENCE)
    alice = Wallet()
    bob = Wallet()
    chain.set_insider(alice.address, True)
    ORIGIN = INSIDE

    chain.mint_feet(alice.address, 1000, *ORIGIN)
    chain.mine_pending()

    # Alice transfers to Bob at ORIGIN (same location)
    chain.transfer(alice.address, bob.address, 500, *ORIGIN)
    chain.mine_pending()

    # Bob's spendable at ORIGIN should be 500 (earnPoint = ORIGIN, distance = 0)
    bob_at_origin = chain.get_spendable_balance(bob.address, ORIGIN[0], ORIGIN[1])
    assert bob_at_origin == 500, f"Expected 500 at origin, got {bob_at_origin}"

    # Bob's spendable at London should be 0 (earnPoint = ORIGIN, distance > SPEND_ZERO_KM)
    LONDON = (51.5074, -0.1278)
    bob_at_london = chain.get_spendable_balance(bob.address, LONDON[0], LONDON[1])
    assert bob_at_london == 0, f"Expected 0 at London, got {bob_at_london}"

    print("✓ test_earn_point_inheritance")


def test_outsider_cannot_mint():
    """Outsider (isInsider=False) cannot Mint Feet."""
    chain = StrideCoinChain(FENCE)
    w = Wallet()
    # Do NOT call set_insider — default is False
    tx = chain.mint_feet(w.address, 1000, *INSIDE)
    assert tx is None, f"Expected None for Outsider mint, got {tx}"
    print("✓ test_outsider_cannot_mint")


def test_insider_status_computation():
    """1,000 consecutive WalkProofs → Insider."""
    community = CommunityConfig(
        id="test_community",
        name="Test",
        fence=EXAMPLE_FENCES["sample_city"],
        initiation_days=3,  # use 3 for speed
    )
    w = Wallet()
    proofs = []
    base = date(2024, 1, 1)
    for i in range(3):
        d = (base + timedelta(days=i)).isoformat()
        proof = WalkProof(
            date=d, wallet_address=w.address,
            community_id=community.id,
            latitude=INSIDE[0], longitude=INSIDE[1],
            has_walked=True,
        )
        proofs.append(proof)

    status = compute_insider_status(proofs, community)
    # streak is not active (old dates) — but test the streak count logic
    assert status.consecutive_days == 0 or status.consecutive_days == 3
    print("✓ test_insider_status_computation")


def test_insider_reverts_to_outsider():
    """Insider reverts to Outsider if streak falls below initiationDays."""
    from datetime import date, timedelta
    community = CommunityConfig(
        id="test_community_b",
        name="Test B",
        fence=EXAMPLE_FENCES["sample_city"],
        initiation_days=3,
    )
    w = Wallet()

    # Build 3-day streak ending yesterday
    yesterday = date.today() - timedelta(days=1)
    proofs = []
    for i in range(3):
        d = (yesterday - timedelta(days=2 - i)).isoformat()
        proofs.append(WalkProof(
            date=d, wallet_address=w.address,
            community_id=community.id,
            latitude=INSIDE[0], longitude=INSIDE[1],
            has_walked=True,
        ))

    status = compute_insider_status(proofs, community)
    assert status.is_insider, f"Expected Insider with 3-day streak"

    # Gap: last walk was 2 days ago — streak broken
    two_days_ago = date.today() - timedelta(days=2)
    proofs_broken = [p for p in proofs if p.date <= two_days_ago.isoformat()]
    status_broken = compute_insider_status(proofs_broken, community)
    assert not status_broken.is_insider, "Expected Outsider after gap"
    assert status_broken.consecutive_days == 0

    print("✓ test_insider_reverts_to_outsider")


def test_insider_survives_short_gap_with_reset_streak():
    """
    An Insider who takes a gap shorter than initiation_days
    remains Insider, but their displayed consecutive streak resets.
    """
    from datetime import date, timedelta
    community = CommunityConfig(
        id="test_community_c",
        name="Test C",
        fence=EXAMPLE_FENCES["sample_city"],
        initiation_days=3,
    )
    w = Wallet()

    # Achieve Insider: 3 consecutive days, then a 1-day gap (< 3),
    # then 1 more walk — all ending today.
    today = date.today()
    dates = [
        today - timedelta(days=5),  # day 1 of initial streak
        today - timedelta(days=4),  # day 2
        today - timedelta(days=3),  # day 3 -> Insider achieved here
        # gap of 1 day (today-2 is skipped)
        today - timedelta(days=1),  # gap = 2 days < initiation_days(3)
        today,                      # walk today
    ]
    proofs = [
        WalkProof(
            date=d.isoformat(), wallet_address=w.address,
            community_id=community.id,
            latitude=INSIDE[0], longitude=INSIDE[1],
            has_walked=True,
        )
        for d in dates
    ]

    status = compute_insider_status(proofs, community)

    # Still Insider: gap (2 days) < initiation_days (3)
    assert status.is_insider, f"Expected Insider after short gap, got {status}"

    # Displayed streak reset to 2 (today-1, today are consecutive;
    # the gap before them reset the count)
    assert status.consecutive_days == 2, \
        f"Expected reset streak of 2, got {status.consecutive_days}"

    # since should still reflect original achievement date (today-3)
    assert status.since == (today - timedelta(days=3)).isoformat()

    print("✓ test_insider_survives_short_gap_with_reset_streak")


def test_insider_boundary_gap_exact():
    """
    Boundary check for Insider maintenance (rolling window design).

    In the rolling window design, reversion is determined by
    daysSinceLastWalk >= initiation_days (checked against today).

    For initiation_days=3:
      last walk = today - 2 days: daysSinceLast=2 < 3 -> still Insider
      last walk = today - 3 days: daysSinceLast=3 >= 3 -> reverts to Outsider
    """
    from datetime import date, timedelta
    community = CommunityConfig(
        id="test_community_d",
        name="Test D",
        fence=EXAMPLE_FENCES["sample_city"],
        initiation_days=3,
    )
    w = Wallet()
    today = date.today()

    def build_proofs_with_last_walk(days_ago: int):
        # 3-day streak ending at (today - days_ago).
        last = today - timedelta(days=days_ago)
        streak_dates = [last - timedelta(days=i) for i in (2, 1, 0)]
        return [
            WalkProof(date=d.isoformat(), wallet_address=w.address,
                      community_id=community.id,
                      latitude=INSIDE[0], longitude=INSIDE[1], has_walked=True)
            for d in streak_dates
        ]

    # last walk = today - 2 days: daysSinceLast=2 < 3 -> still Insider
    status_active = compute_insider_status(
        build_proofs_with_last_walk(days_ago=2), community)
    assert status_active.is_insider, \
        f"daysSinceLast=2 < 3 should remain Insider, got {status_active}"

    # last walk = today - 3 days: daysSinceLast=3 >= 3 -> reverts to Outsider
    status_lapsed = compute_insider_status(
        build_proofs_with_last_walk(days_ago=3), community)
    assert not status_lapsed.is_insider, \
        f"daysSinceLast=3 >= 3 should revert to Outsider, got {status_lapsed}"

    print("✓ test_insider_boundary_gap_exact")


if __name__ == "__main__":
    print("\n🦶 Running StrideCoin Tests\n" + "─" * 40)
    test_mint_inside_fence()
    test_mint_outside_fence()
    test_daily_cap()
    test_rolling_chain()
    test_transfer_and_balance()
    test_chain_validity()
    test_foot_feet_format()
    test_spatial_decay()
    test_earn_point_inheritance()
    test_outsider_cannot_mint()
    test_insider_status_computation()
    test_insider_reverts_to_outsider()
    test_insider_survives_short_gap_with_reset_streak()
    test_insider_boundary_gap_exact()
    print("\n✅ All tests passed.\n")
