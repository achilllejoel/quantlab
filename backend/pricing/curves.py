from bisect import bisect_left
from dataclasses import dataclass
from math import exp, isfinite


@dataclass(frozen=True)
class ZeroCurve:
    """Zero-coupon curve with continuously compounded rates.

    Rates are interpolated linearly between maturities and held
    flat before the first and after the last one, so a single
    point describes a flat curve.
    """

    maturities: tuple[float, ...]
    rates: tuple[float, ...]

    def __post_init__(self):
        if not self.maturities:
            raise ValueError("The curve needs at least one point")
        if len(self.maturities) != len(self.rates):
            raise ValueError("Each curve maturity needs one rate")
        if not all(isfinite(x) for x in (*self.maturities, *self.rates)):
            raise ValueError("Curve values must be finite")
        if self.maturities[0] <= 0:
            raise ValueError("Curve maturities must be positive")
        if any(
            b <= a for a, b in zip(self.maturities, self.maturities[1:])
        ):
            raise ValueError("Curve maturities must be strictly increasing")

    @classmethod
    def from_points(cls, points) -> "ZeroCurve":
        """Build a curve from (maturity, rate) pairs in any order."""
        ordered = sorted(points)
        return cls(
            maturities=tuple(t for t, _ in ordered),
            rates=tuple(r for _, r in ordered),
        )

    def zero_rate(self, t: float) -> float:
        if t <= self.maturities[0]:
            return self.rates[0]
        if t >= self.maturities[-1]:
            return self.rates[-1]

        i = bisect_left(self.maturities, t)
        t0, t1 = self.maturities[i - 1], self.maturities[i]
        r0, r1 = self.rates[i - 1], self.rates[i]
        return r0 + (r1 - r0) * (t - t0) / (t1 - t0)

    def discount_factor(self, t: float) -> float:
        return exp(-self.zero_rate(t) * t)

    def shifted(self, shift: float) -> "ZeroCurve":
        """Return the curve after a parallel shift (0.0001 = 1 bp)."""
        return ZeroCurve(
            self.maturities, tuple(r + shift for r in self.rates)
        )
