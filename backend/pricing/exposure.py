from math import ceil

import numpy as np

from .curves import ZeroCurve
from .hull_white import HullWhite
from .schedule import payment_times
from .swaps import SwapParams, swap_npv


MAX_MATURITY = 30.0
SEED = 20240101
ONE_DAY = 1 / 365


def _time_grid(p: SwapParams) -> list[float]:
    """Payment dates plus an even grid, about monthly up to 10 years.

    A point one day before each payment captures the jump there.
    """
    steps = min(120, max(24, ceil(p.maturity * 12)))
    dates = {
        *payment_times(p.maturity, p.fixed_frequency),
        *payment_times(p.maturity, p.floating_frequency),
    }
    grid = sorted({
        0.0,
        *dates,
        *(d - ONE_DAY for d in dates if d > ONE_DAY),
        *(p.maturity * i / steps for i in range(steps)),
    })
    # Merge points that differ only by rounding, keeping payment dates.
    merged = []
    for t in grid:
        if merged and t - merged[-1] < 1e-9:
            if t in dates:
                merged[-1] = t
            continue
        merged.append(t)
    return merged


def simulate_swap(
    p: SwapParams,
    model: HullWhite,
    paths: int,
    seed: int = SEED,
) -> tuple[list[float], np.ndarray, np.ndarray]:
    """Return dates, swap values and discount factors on every path.

    On a payment date the value excludes the payment just made.
    Between resets, the floating coupon in progress keeps the rate
    set at the start of its period.
    """
    initial_value = swap_npv(p, model.curve)  # also validates p
    if p.maturity > MAX_MATURITY:
        raise ValueError("Maturity cannot exceed 30 years")

    grid = _time_grid(p)
    states, discounts = model.simulate_with_discounts(grid, paths, seed)
    sign = 1.0 if p.position == "payer" else -1.0

    fixed_times = payment_times(p.maturity, p.fixed_frequency)
    fixed_accruals = np.diff([0.0, *fixed_times])
    float_times = payment_times(p.maturity, p.floating_frequency)

    values = np.zeros((len(grid), paths))
    values[0] = initial_value
    next_reset = 0
    growth = None  # 1 + rate * accrual of the coupon in progress

    for i, t in enumerate(grid[:-1]):
        x = states[i]

        if next_reset < len(float_times) and (
            t == 0.0 or t >= float_times[next_reset] - 1e-9
        ):
            if t > 0.0:
                next_reset += 1
            growth = 1.0 / model.discount_factors(
                t, [float_times[next_reset]], x
            )[0]

        if i == 0:
            continue

        first = next(
            j for j, s in enumerate(fixed_times) if s > t + 1e-9
        )
        remaining = fixed_times[first:]
        bonds = model.discount_factors(
            t, [*remaining, float_times[next_reset]], x
        )
        annuity = fixed_accruals[first:] @ bonds[:-1]
        floating = growth * bonds[-1] - bonds[-2]
        values[i] = sign * p.notional * (
            floating - p.fixed_rate * annuity
        )

    return grid, values, discounts


def simulate_swap_values(
    p: SwapParams,
    model: HullWhite,
    paths: int,
    seed: int = SEED,
) -> tuple[list[float], np.ndarray]:
    return simulate_swap(p, model, paths, seed)[:2]


def _time_average(times, values) -> float:
    times, values = np.asarray(times), np.asarray(values)
    area = np.sum(np.diff(times) * (values[1:] + values[:-1]) / 2)
    return float(area / times[-1])


def swap_exposure(
    p: SwapParams,
    curve: ZeroCurve,
    volatility: float = 0.01,
    mean_reversion: float = 0.03,
    confidence: float = 0.95,
    paths: int = 5000,
    seed: int = SEED,
) -> dict:
    """Exposure profile of one uncollateralised swap.

    Exposure is what the counterparty owes: max(value, 0). Amounts
    are risk-neutral and not discounted back to today.
    """
    if not 0.5 <= confidence < 1:
        raise ValueError("Confidence must be between 0.5 and 1")

    model = HullWhite(curve, volatility, mean_reversion)
    times, values = simulate_swap_values(p, model, paths, seed)

    exposure = np.maximum(values, 0.0)
    expected = exposure.mean(axis=1)
    negative = np.minimum(values, 0.0).mean(axis=1)
    pfe = np.quantile(exposure, confidence, axis=1)

    if not np.all(np.isfinite(values)):
        raise ValueError("Parameters produce non-finite results")

    top_ee, top_pfe = int(expected.argmax()), int(pfe.argmax())
    return {
        "results": {
            "npv": float(values[0, 0]),
            "peak_pfe": float(pfe[top_pfe]),
            "peak_pfe_time": float(times[top_pfe]),
            "peak_expected_exposure": float(expected[top_ee]),
            "peak_expected_exposure_time": float(times[top_ee]),
            "expected_positive_exposure": _time_average(times, expected),
            "expected_negative_exposure": _time_average(times, negative),
        },
        "profile": [
            {
                "time": float(t),
                "expected_exposure": float(e),
                "negative_exposure": float(n),
                "pfe": float(q),
            }
            for t, e, n, q in zip(times, expected, negative, pfe)
        ],
    }
