from dataclasses import dataclass
from math import ceil, isfinite

import numpy as np

from .curves import ZeroCurve
from .exposure import SEED, simulate_swap
from .hull_white import HullWhite
from .swaps import BASIS_POINT, SwapParams, price_swap


@dataclass(frozen=True)
class CreditParams:
    """Credit quality from a flat CDS spread (0.01 = 100 bp).

    The default intensity is spread / (1 - recovery).
    """

    spread: float
    recovery: float = 0.4

    def __post_init__(self):
        if not (isfinite(self.spread) and isfinite(self.recovery)):
            raise ValueError("Credit parameters must be finite")
        if self.spread < 0:
            raise ValueError("Credit spread cannot be negative")
        if not 0 <= self.recovery < 1:
            raise ValueError("Recovery must be at least 0 and below 1")

    @property
    def hazard_rate(self) -> float:
        return self.spread / (1.0 - self.recovery)

    def default_probability(self, t):
        return -np.expm1(-self.hazard_rate * np.asarray(t))


def cumulative_credit_charge(
    times, discounted_exposure, credit: CreditParams
) -> np.ndarray:
    """Expected discounted loss from default, up to each date.

    Each interval uses its average exposure and the probability of
    defaulting within it.
    """
    exposure = np.asarray(discounted_exposure)
    average = (exposure[1:] + exposure[:-1]) / 2
    default = np.diff(credit.default_probability(times))
    losses = (1.0 - credit.recovery) * average * default
    return np.concatenate(([0.0], np.cumsum(losses)))


def _yearly_table(times, charge, discounted_exposure, credit) -> list[dict]:
    maturity = times[-1]
    exposure = np.asarray(discounted_exposure)
    area = np.concatenate((
        [0.0],
        np.cumsum(np.diff(times) * (exposure[1:] + exposure[:-1]) / 2),
    ))
    rows = []
    for year in range(1, ceil(maturity - 1e-9) + 1):
        start, end = year - 1, min(year, maturity)
        charges = np.interp([start, end], times, charge)
        areas = np.interp([start, end], times, area)
        defaults = credit.default_probability([start, end])
        rows.append({
            "year": year,
            "average_exposure": float((areas[1] - areas[0]) / (end - start)),
            "default_probability": float(defaults[1] - defaults[0]),
            "cva": float(charges[1] - charges[0]),
        })
    return rows


def swap_cva(
    p: SwapParams,
    curve: ZeroCurve,
    counterparty: CreditParams,
    own: CreditParams = CreditParams(0.0),
    volatility: float = 0.01,
    mean_reversion: float = 0.03,
    paths: int = 5000,
    seed: int = SEED,
) -> dict:
    """CVA and DVA of one uncollateralised swap.

    Both are positive amounts, so the adjusted value is
    npv - cva + dva. Defaults are independent of interest rates (no
    wrong-way risk), and each side is treated on its own.
    """
    model = HullWhite(curve, volatility, mean_reversion)
    times, values, discounts = simulate_swap(p, model, paths, seed)
    times = np.asarray(times)

    owed_to_us = (discounts * np.maximum(values, 0.0)).mean(axis=1)
    owed_by_us = (discounts * np.maximum(-values, 0.0)).mean(axis=1)
    if not (np.all(np.isfinite(owed_to_us)) and np.all(
        np.isfinite(owed_by_us)
    )):
        raise ValueError("Parameters produce non-finite results")

    def cva_for(spread: float) -> float:
        credit = CreditParams(spread, counterparty.recovery)
        return float(cumulative_credit_charge(times, owed_to_us, credit)[-1])

    charge = cumulative_credit_charge(times, owed_to_us, counterparty)
    cva = float(charge[-1])
    dva = float(cumulative_credit_charge(times, owed_by_us, own)[-1])
    swap = price_swap(p, curve)

    # Chart range: at least 500 bp, and always past the chosen spread.
    top = max(500, ceil(counterparty.spread / BASIS_POINT / 50 - 1e-9) * 50)
    return {
        "results": {
            "npv": swap["npv"],
            "cva": cva,
            "dva": dva,
            "adjusted_value": swap["npv"] - cva + dva,
            "cva_running_spread": cva / (p.notional * swap["annuity"]),
            "cs01": cva_for(counterparty.spread + BASIS_POINT) - cva,
            "default_probability": float(
                counterparty.default_probability(p.maturity)
            ),
        },
        "yearly": _yearly_table(times, charge, owed_to_us, counterparty),
        "spread_curve": [
            {
                "spread_bp": float(bp),
                "cva": cva_for(float(bp) * BASIS_POINT),
            }
            for bp in np.linspace(0, top, 51)
        ],
    }
