"""
StrideCoin - Demo
---------------
Run this to see StrideCoin in action.

  python demo.py
"""

import sys
sys.path.insert(0, ".")

from core.blockchain import StrideCoinChain
from core.geofence import EXAMPLE_FENCES
from core.block import Transaction
from wallet.wallet import Wallet


def main():
    print("\n" + "═" * 55)
    print("  🦶 StrideCoin Demo")
    print('  "Don\'t work to eat. Walk to eat."')
    print("═" * 55)

    # --- Setup ---
    fence = EXAMPLE_FENCES["sample_city"]
    chain = StrideCoinChain(fence, max_height=10)
    chain.status()

    alice = Wallet()
    bob = Wallet()
    print(f"  Alice: {alice.address[:16]}…")
    print(f"  Bob:   {bob.address[:16]}…\n")

    INSIDE = (35.6762, 139.6503)
    OUTSIDE = (51.5074, -0.1278)  # London

    # --- Day 1: Alice walks 8,500 steps ---
    print("📅 Day 1 — Alice walks 8,500 steps")
    chain.mint_feet(alice.address, 8_500, *INSIDE)
    chain.mine_pending()
    print(f"  Balance → {Transaction.format_amount(chain.get_balance(alice.address))}\n")

    # --- Day 1: Bob walks 10,000 steps (capped at 8,000) ---
    print("📅 Day 1 — Bob walks 10,000 steps (capped at 8,000)")
    chain.mint_feet(bob.address, 10_000, *INSIDE)
    chain.mine_pending()
    print(f"  Balance → {Transaction.format_amount(chain.get_balance(bob.address))}\n")

    # --- Alice buys lunch from Bob (350 Feet) ---
    print("🍱 Alice pays Bob 350 Feet for lunch")
    chain.transfer(alice.address, bob.address, 350, *INSIDE)
    chain.mine_pending()
    print(f"  Alice → {Transaction.format_amount(chain.get_balance(alice.address))}")
    print(f"  Bob   → {Transaction.format_amount(chain.get_balance(bob.address))}\n")

    # --- Attempt from outside geo-fence ---
    print("🚫 Alice tries to send Feet from London (outside geo-fence)")
    chain.transfer(alice.address, bob.address, 100, *OUTSIDE)
    print()

    # --- Rolling chain demo ---
    print("⌛ Fast-forward: mining many blocks to trigger rolling…")
    chain2 = StrideCoinChain(fence, max_height=5)
    temp = Wallet()
    for i in range(7):
        chain2.mint_feet(temp.address, 100, *INSIDE)
        chain2.mine_pending()
    print(f"  Final chain height: {chain2.height} (max: {chain2.max_height})\n")

    # --- Final status ---
    chain.status()
    print(f"  Chain valid: {chain.is_valid()}")
    print("\n" + "═" * 55 + "\n")


if __name__ == "__main__":
    main()
