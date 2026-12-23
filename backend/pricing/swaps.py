from dataclasses import dataclass
from math import isfinite

from .curves import ZeroCurve
from .schedule import payment_times


SUPPORTED_FREQUENCIES = (1, 2, 4)
BASIS_POINT = 1e-4


@dataclass(frozen=True)
class SwapParams:
    """Fixed-for-floating swap starting today, without a spread.

    position is "payer" (pay fixed, receive floating) or "receiver".
    """

    notional: float
    fixed_rate: float
    maturity: float
    fixed_frequency: int = 1
    floating_frequency: int = 2
    position: str = "payer"


def _validate(p: SwapParams) -> None:
    if not all(isfinite(x) for x in (
        p.notional, p.fixed_rate, p.maturity
    )):
        raise ValueError("All parameters must be finite")
    if p.notional <= 0:
        raise ValueError("Notional must be positive")
    if p.maturity <= 0:
        raise ValueError("Maturity must be positive")
    if (
        p.fixed_frequency not in SUPPORTED_FREQUENCIES
        or p.floating_frequency not in SUPPORTED_FREQUENCIES
    ):
        raise ValueError("Frequencies must be 1, 2 or 4")
    if p.position not in ("payer", "receiver"):
        raise ValueError("position must be 'payer' or 'receiver'")


def _periods(maturity: float, frequency: int) -> list[tuple[float, float]]:
    times = payment_times(maturity, frequency)
    return list(zip([0.0, *times], times))


def _leg_row(end, accrual, rate, discount, notional) -> dict:
    cash_flow = notional * rate * accrual
    return {
        "time": float(end),
        "accrual": float(accrual),
        "rate": float(rate),
        "cash_flow": float(cash_flow),
        "discount_factor": float(discount),
        "present_value": float(cash_flow * discount),
    }


def fixed_leg(p: SwapParams, curve: ZeroCurve) -> list[dict]:
    _validate(p)
    return [
        _leg_row(
            end,
            end - start,
            p.fixed_rate,
            curve.discount_factor(end),
            p.notional,
        )
        for start, end in _periods(p.maturity, p.fixed_frequency)
    ]


def floating_leg(p: SwapParams, curve: ZeroCurve) -> list[dict]:
    """Project floating coupons at the curve's forward rates."""
    _validate(p)
    rows = []
    for start, end in _periods(p.maturity, p.floating_frequency):
        discount = curve.discount_factor(end)
        forward = (
            curve.discount_factor(start) / discount - 1.0
        ) / (end - start)
        rows.append(
            _leg_row(end, end - start, forward, discount, p.notional)
        )
    return rows


def _annuity(p: SwapParams, curve: ZeroCurve) -> float:
    return sum(
        (end - start) * curve.discount_factor(end)
        for start, end in _periods(p.maturity, p.fixed_frequency)
    )


def swap_npv(p: SwapParams, curve: ZeroCurve) -> float:
    """Value of the swap to its holder.

    With one curve for projection and discounting, the floating
    leg is worth notional * (1 - DF(maturity)).
    """
    _validate(p)
    floating = p.notional * (1.0 - curve.discount_factor(p.maturity))
    fixed = p.notional * p.fixed_rate * _annuity(p, curve)
    sign = 1.0 if p.position == "payer" else -1.0
    return sign * (floating - fixed)


def price_swap(p: SwapParams, curve: ZeroCurve) -> dict:
    """Price the swap.

    dv01 is the change in NPV for a +1 bp parallel shift of the
    zero curve, so it is signed: positive for a payer swap.
    """
    npv = swap_npv(p, curve)
    annuity = _annuity(p, curve)
    floating = 1.0 - curve.discount_factor(p.maturity)

    up = swap_npv(p, curve.shifted(BASIS_POINT))
    down = swap_npv(p, curve.shifted(-BASIS_POINT))

    return {
        "npv": float(npv),
        "par_rate": float(floating / annuity),
        "fixed_leg_pv": float(p.notional * p.fixed_rate * annuity),
        "floating_leg_pv": float(p.notional * floating),
        "annuity": float(annuity),
        "dv01": float((up - down) / 2.0),
    }


def swap_curve_shifts(
    p: SwapParams,
    curve: ZeroCurve,
    max_shift_bp: int = 300,
    step_bp: int = 10,
) -> list[dict]:
    """Revalue the swap after parallel shifts of the whole curve."""
    return [
        {
            "shift_bp": bp,
            "npv": float(swap_npv(p, curve.shifted(bp * BASIS_POINT))),
        }
        for bp in range(-max_shift_bp, max_shift_bp + 1, step_bp)
    ]
