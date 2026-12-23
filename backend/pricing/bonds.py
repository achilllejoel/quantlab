from dataclasses import dataclass
from math import exp, expm1, isfinite

from scipy.optimize import brentq

from .curves import ZeroCurve
from .schedule import payment_times


SUPPORTED_FREQUENCIES = (1, 2, 4)


@dataclass(frozen=True)
class BondParams:
    face_value: float
    coupon_rate: float
    maturity: float
    frequency: int = 2


def _validate(p: BondParams) -> None:
    if not all(isfinite(x) for x in (
        p.face_value, p.coupon_rate, p.maturity
    )):
        raise ValueError("All parameters must be finite")
    if p.face_value <= 0:
        raise ValueError("Face value must be positive")
    if p.coupon_rate < 0:
        raise ValueError("Coupon rate cannot be negative")
    if p.maturity <= 0:
        raise ValueError("Maturity must be positive")
    if p.frequency not in SUPPORTED_FREQUENCIES:
        raise ValueError("Frequency must be 1, 2 or 4")


def bond_cash_flows(p: BondParams) -> list[tuple[float, float]]:
    """Return (time, amount) pairs.

    Coupon dates are counted back from maturity, so the first
    period is shorter when maturity is not a whole number of periods.
    """
    _validate(p)

    coupon = p.face_value * p.coupon_rate / p.frequency
    flows = [
        (t, coupon) for t in payment_times(p.maturity, p.frequency)
    ]
    flows[-1] = (p.maturity, coupon + p.face_value)
    return flows


def _present_value(flows, curve: ZeroCurve) -> float:
    return sum(cf * curve.discount_factor(t) for t, cf in flows)


def _continuous_yield(flows, curve: ZeroCurve, price: float) -> float:
    # The yield always lies between the lowest and highest curve rate.
    low = min(curve.rates) - 1e-4
    high = max(curve.rates) + 1e-4
    return brentq(
        lambda y: sum(cf * exp(-y * t) for t, cf in flows) - price,
        low,
        high,
        xtol=1e-14,
    )


def price_bond(p: BondParams, curve: ZeroCurve) -> dict:
    """Price a fixed-rate bond off a zero curve.

    The yield is compounded at the coupon frequency. Durations,
    convexity and DV01 are measured against that yield, on the
    dirty price.
    """
    flows = bond_cash_flows(p)
    f = p.frequency

    dirty = _present_value(flows, curve)
    coupon = p.face_value * p.coupon_rate / f
    elapsed = max(0.0, 1.0 - flows[0][0] * f)
    accrued = coupon * elapsed

    y_cont = _continuous_yield(flows, curve, dirty)
    ytm = f * expm1(y_cont / f)
    growth = 1.0 + ytm / f

    weights = [(t, cf * exp(-y_cont * t) / dirty) for t, cf in flows]
    macaulay = sum(t * w for t, w in weights)
    modified = macaulay / growth
    convexity = sum(
        t * (t + 1.0 / f) * w for t, w in weights
    ) / growth**2

    return {
        "clean_price": float(dirty - accrued),
        "dirty_price": float(dirty),
        "accrued_interest": float(accrued),
        "yield_to_maturity": float(ytm),
        "macaulay_duration": float(macaulay),
        "modified_duration": float(modified),
        "convexity": float(convexity),
        "dv01": float(modified * dirty * 1e-4),
    }


def bond_cash_flow_table(p: BondParams, curve: ZeroCurve) -> list[dict]:
    table = []
    for t, cf in bond_cash_flows(p):
        df = curve.discount_factor(t)
        table.append({
            "time": float(t),
            "cash_flow": float(cf),
            "zero_rate": float(curve.zero_rate(t)),
            "discount_factor": float(df),
            "present_value": float(cf * df),
        })
    return table


def bond_curve_shifts(
    p: BondParams,
    curve: ZeroCurve,
    max_shift_bp: int = 300,
    step_bp: int = 10,
) -> list[dict]:
    """Reprice the bond after parallel shifts of the whole curve."""
    flows = bond_cash_flows(p)
    accrued = (
        p.face_value * p.coupon_rate / p.frequency
        * max(0.0, 1.0 - flows[0][0] * p.frequency)
    )
    return [
        {
            "shift_bp": bp,
            "clean_price": float(
                _present_value(flows, curve.shifted(bp * 1e-4)) - accrued
            ),
        }
        for bp in range(-max_shift_bp, max_shift_bp + 1, step_bp)
    ]
