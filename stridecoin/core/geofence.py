"""
StrideCoin - Geo-fence
---------------------
StrideCoin is born, spent, and dies locally.
Transactions outside the municipal boundary are invalid.
"""

from dataclasses import dataclass
from typing import List, Tuple
import math


@dataclass
class GeoFence:
    """
    Defines a circular municipal boundary.
    For polygon support, extend with GeoJSON loading.
    """
    name: str            # e.g. "City of Stockton, CA"
    center_lat: float
    center_lng: float
    radius_km: float     # boundary radius in kilometers

    def contains(self, lat: float, lng: float) -> bool:
        """Return True if the coordinate is within the municipal boundary."""
        distance = self._haversine(self.center_lat, self.center_lng, lat, lng)
        return distance <= self.radius_km

    def _haversine(self, lat1: float, lng1: float, lat2: float, lng2: float) -> float:
        """Calculate great-circle distance in km between two coordinates."""
        R = 6371  # Earth radius in km
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlambda = math.radians(lng2 - lng1)

        a = math.sin(dphi / 2) ** 2 + \
            math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
        return 2 * R * math.asin(math.sqrt(a))

    def __repr__(self):
        return f"GeoFence({self.name}, r={self.radius_km}km)"


# Example municipalities — replace with real GeoJSON for production
EXAMPLE_FENCES = {
    "stockton_ca": GeoFence(
        name="City of Stockton, CA",
        center_lat=37.9577,
        center_lng=-121.2908,
        radius_km=15.0,
    ),
    "sample_city": GeoFence(
        name="Sample City",
        center_lat=35.6762,   # Tokyo for demo
        center_lng=139.6503,
        radius_km=10.0,
    ),
}
