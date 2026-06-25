"""
StrideCoin - Wallet
-----------------
Simple key-pair wallet for managing Feet.
"""

import hashlib
import os


class Wallet:
    """
    A StrideCoin wallet.
    In production, use proper elliptic curve cryptography (secp256k1).
    This is a simplified prototype using SHA-256 keypairs.
    """

    def __init__(self):
        self.private_key = self._generate_key()
        self.address = self._derive_address(self.private_key)

    def _generate_key(self) -> str:
        return hashlib.sha256(os.urandom(32)).hexdigest()

    def _derive_address(self, private_key: str) -> str:
        return "SDC_" + hashlib.sha256(private_key.encode()).hexdigest()[:32]

    def __repr__(self):
        return f"Wallet({self.address[:12]}…)"
