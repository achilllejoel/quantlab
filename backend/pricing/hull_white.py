from dataclasses import dataclass
from math import exp, expm1, isfinite, sqrt

import numpy as np

from .curves import ZeroCurve


@dataclass(frozen=True)
class HullWhite:
    """One-factor Hull-White model fitted to a zero curve.

    The short rate is r(t) = f(0, t) + x(t), where f is the curve's
    instantaneous forward rate and x starts at zero. Volatility is
    absolute: 0.01 means 100 bp a year.
    """

    curve: ZeroCurve
    volatility: float
    mean_reversion: float

    def __post_init__(self):
        if not (isfinite(self.volatility) and isfinite(self.mean_reversion)):
            raise ValueError("Model parameters must be finite")
        if self.volatility < 0 or self.mean_reversion < 0:
            raise ValueError("Model parameters cannot be negative")

    def loading(self, tau: float) -> float:
        """Sensitivity of a zero-coupon bond of length tau to x."""
        a = self.mean_reversion
        return tau if a < 1e-8 else -expm1(-a * tau) / a

    def variance(self, t: float) -> float:
        a = self.mean_reversion
        scale = t if a < 1e-8 else -expm1(-2 * a * t) / (2 * a)
        return self.volatility**2 * scale

    def mean(self, t: float) -> float:
        """Risk-neutral mean of x(t)."""
        return 0.5 * self.volatility**2 * self.loading(t)**2

    def integral_variance(self, t: float) -> float:
        """Variance of the integral of x over [0, t]."""
        a = self.mean_reversion
        if a * t < 1e-2:
            # Series form: the exact one loses precision here.
            u = a * t
            scale = t**3 * (1 / 3 - u / 4 + 7 * u**2 / 60)
        else:
            scale = (
                t - 2 * self.loading(t) - expm1(-2 * a * t) / (2 * a)
            ) / a**2
        return self.volatility**2 * scale

    def simulate(self, times, paths: int, seed: int) -> np.ndarray:
        """Return x with shape (len(times), paths), without time-step bias.

        Paths come in antithetic pairs, so paths must be even.
        """
        return self.simulate_with_discounts(times, paths, seed)[0]

    def simulate_with_discounts(
        self, times, paths: int, seed: int
    ) -> tuple[np.ndarray, np.ndarray]:
        """Return x and the discount factor to today, path by path."""
        if paths < 2 or paths % 2:
            raise ValueError("The number of paths must be even")

        rng = np.random.default_rng(seed)
        integral_rng = np.random.default_rng([seed, 1])
        states = np.empty((len(times), paths))
        discounts = np.empty((len(times), paths))
        centred = np.zeros(paths)
        integral = np.zeros(paths)
        previous = 0.0
        for i, t in enumerate(times):
            step = t - previous
            draws = rng.standard_normal(paths // 2)
            others = integral_rng.standard_normal(paths // 2)
            draws = np.concatenate((draws, -draws))
            others = np.concatenate((others, -others))

            # x and its integral move together over the step.
            deviation = sqrt(self.variance(step))
            covariance = 0.5 * (self.volatility * self.loading(step))**2
            shared = covariance / deviation if deviation > 0 else 0.0
            own = sqrt(max(self.integral_variance(step) - shared**2, 0.0))

            integral = (
                integral
                + self.loading(step) * centred
                + shared * draws
                + own * others
            )
            centred = (
                centred * exp(-self.mean_reversion * step)
                + deviation * draws
            )
            states[i] = centred + self.mean(t)
            discounts[i] = self.curve.discount_factor(t) * np.exp(
                -integral - 0.5 * self.integral_variance(t)
            )
            previous = t
        return states, discounts

    def discount_factors(self, t: float, maturities, x) -> np.ndarray:
        """Bond prices P(t, T), shape (len(maturities), len(x))."""
        base = self.curve.discount_factor(t)
        ratios = np.array([
            self.curve.discount_factor(m) / base for m in maturities
        ])
        loadings = np.array([self.loading(m - t) for m in maturities])
        convexity = 0.5 * loadings**2 * self.variance(t)
        return (ratios * np.exp(-convexity))[:, None] * np.exp(
            -np.outer(loadings, x)
        )
