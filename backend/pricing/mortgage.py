from dataclasses import dataclass
from math import expm1, isfinite, log1p


MAX_TERM_MONTHS = 600
MAX_ANNUAL_RATE = 0.3  # higher rates lose precision on long terms


@dataclass(frozen=True)
class MortgageParams:
    """Fixed-rate loan repaid monthly in equal instalments.

    The annual rate is nominal: each month charges a twelfth of it.
    """

    property_price: float
    down_payment: float
    annual_rate: float
    term_months: int
    extra_payment: float = 0.0

    @property
    def loan_amount(self) -> float:
        return self.property_price - self.down_payment


def _validate(p: MortgageParams) -> None:
    if not all(isfinite(x) for x in (
        p.property_price, p.down_payment, p.annual_rate, p.extra_payment
    )):
        raise ValueError("All parameters must be finite")
    if p.down_payment < 0 or p.extra_payment < 0:
        raise ValueError("Payments cannot be negative")
    if p.loan_amount <= 0:
        raise ValueError("Down payment must be less than the property price")
    if not 0 <= p.annual_rate <= MAX_ANNUAL_RATE:
        raise ValueError("Interest rate must be between 0% and 30%")
    if not 1 <= p.term_months <= MAX_TERM_MONTHS:
        raise ValueError("Term must be between 1 and 600 months")


def monthly_payment(p: MortgageParams) -> float:
    """Contractual instalment, before any extra payment."""
    _validate(p)
    rate = p.annual_rate / 12
    if rate == 0:
        return p.loan_amount / p.term_months
    return p.loan_amount * rate / -expm1(-p.term_months * log1p(rate))


def repayment_schedule(
    p: MortgageParams, extra_payment: float | None = None
) -> list[dict]:
    """Return one row per month until the loan is repaid.

    Extra payments shorten the loan; the instalment stays the same.
    """
    extra = p.extra_payment if extra_payment is None else extra_payment
    instalment = monthly_payment(p) + extra
    rate = p.annual_rate / 12
    balance = p.loan_amount
    rows = []

    for month in range(1, p.term_months + 1):
        interest = balance * rate
        principal = instalment - interest
        # The tolerance avoids a leftover instalment of a rounding error.
        if month == p.term_months or principal >= balance - 1e-6:
            principal = balance
        balance -= principal
        rows.append({
            "month": month,
            "payment": float(interest + principal),
            "interest": float(interest),
            "principal": float(principal),
            "balance": float(balance),
        })
        if balance <= 0:
            break

    return rows


def _balance_after(rows: list[dict], month: int) -> float:
    return rows[month - 1]["balance"] if month <= len(rows) else 0.0


def price_mortgage(p: MortgageParams) -> dict:
    schedule = repayment_schedule(p)
    standard = repayment_schedule(p, extra_payment=0.0)

    interest = sum(row["interest"] for row in schedule)
    standard_interest = sum(row["interest"] for row in standard)

    yearly = []
    for start in range(0, len(schedule), 12):
        rows = schedule[start:start + 12]
        yearly.append({
            "year": start // 12 + 1,
            "payment": sum(row["payment"] for row in rows),
            "interest": sum(row["interest"] for row in rows),
            "principal": sum(row["principal"] for row in rows),
            "balance": rows[-1]["balance"],
        })

    # Yearly points, plus the end when the term is not whole years.
    months = sorted({*range(12, p.term_months + 1, 12), p.term_months})
    balances = [{
        "year": 0.0,
        "balance": float(p.loan_amount),
        "standard_balance": float(p.loan_amount),
    }]
    balances += [
        {
            "year": month / 12,
            "balance": _balance_after(schedule, month),
            "standard_balance": _balance_after(standard, month),
        }
        for month in months
    ]

    return {
        "results": {
            "loan_amount": float(p.loan_amount),
            "monthly_payment": float(monthly_payment(p)),
            "total_monthly_payment": float(
                monthly_payment(p) + p.extra_payment
            ),
            "total_interest": float(interest),
            "total_paid": float(p.loan_amount + interest),
            "loan_to_value": float(p.loan_amount / p.property_price),
            "months_to_repay": len(schedule),
            "months_saved": len(standard) - len(schedule),
            "interest_saved": float(standard_interest - interest),
        },
        "monthly": schedule,
        "yearly": yearly,
        "balances": balances,
    }
