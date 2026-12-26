from dataclasses import dataclass, replace
from math import expm1, isfinite, log1p

from scipy.optimize import brentq

from .mortgage import MAX_ANNUAL_RATE, MortgageParams, monthly_payment


MAX_HORIZON_YEARS = 40
CHART_YEARS = 30
SHIFTS = (-0.02, -0.01, 0.0, 0.01, 0.02)


@dataclass(frozen=True)
class BuyVsRentParams:
    """Buying a home with a mortgage against renting a similar one.

    All rates are yearly fractions (0.02 = 2%). Costs of owning are a
    share of the home's current value. fixed_rate_years = 0 keeps the
    mortgage rate for the whole term; otherwise later_rate applies
    afterwards and the instalment is recalculated.
    """

    mortgage: MortgageParams
    monthly_rent: float
    rent_growth: float
    purchase_cost_rate: float
    owner_cost_rate: float
    price_growth: float
    horizon_years: int
    investment_return: float
    fixed_rate_years: int = 0
    later_rate: float = 0.0
    selling_cost_rate: float = 0.0
    interest_tax_relief: float = 0.0
    investment_tax: float = 0.0
    renter_monthly_costs: float = 0.0
    rental_deposit: float = 0.0
    inflation: float = 0.0

    @property
    def upfront_cash(self) -> float:
        """Cash the buyer pays on day one, which the renter keeps."""
        m = self.mortgage
        return m.down_payment + m.property_price * self.purchase_cost_rate


def _validate(p: BuyVsRentParams) -> None:
    monthly_payment(p.mortgage)  # validates the loan
    amounts = (p.monthly_rent, p.renter_monthly_costs, p.rental_deposit)
    shares = (
        p.purchase_cost_rate, p.owner_cost_rate, p.selling_cost_rate,
        p.interest_tax_relief, p.investment_tax,
    )
    growth = (
        p.rent_growth, p.price_growth, p.investment_return, p.inflation
    )
    if not all(isfinite(x) for x in (
        *amounts, *shares, *growth, p.later_rate
    )):
        raise ValueError("All parameters must be finite")
    if min(amounts) < 0:
        raise ValueError("Amounts cannot be negative")
    if not all(0 <= x <= 1 for x in shares):
        raise ValueError("Costs and taxes must be between 0% and 100%")
    if min(growth) <= -1:
        raise ValueError("Yearly growth must be above -100%")
    if not 0 <= p.later_rate <= MAX_ANNUAL_RATE:
        raise ValueError("Later rate must be between 0% and 30%")
    if p.fixed_rate_years < 0:
        raise ValueError("Fixed-rate period cannot be negative")
    if not 1 <= p.horizon_years <= MAX_HORIZON_YEARS:
        raise ValueError("Years must be between 1 and 40")
    if p.rental_deposit > p.upfront_cash:
        raise ValueError(
            "Rental deposit cannot exceed the cash needed to buy"
        )


def _instalment(balance: float, annual_rate: float, months: int) -> float:
    rate = annual_rate / 12
    if rate == 0:
        return balance / months
    return balance * rate / -expm1(-months * log1p(rate))


def _loan_payments(p: BuyVsRentParams, months: int):
    """Yield (payment, interest, balance) for each month."""
    m = p.mortgage
    balance = m.loan_amount
    rate = m.annual_rate
    instalment = monthly_payment(m)
    reset = p.fixed_rate_years * 12

    for month in range(1, months + 1):
        if balance <= 0:
            yield 0.0, 0.0, 0.0
            continue
        if reset and month == reset + 1 and month <= m.term_months:
            rate = p.later_rate
            instalment = _instalment(
                balance, rate, m.term_months - reset
            )
        interest = balance * rate / 12
        principal = instalment + m.extra_payment - interest
        if month == m.term_months or principal >= balance - 1e-6:
            principal = balance
        balance -= principal
        yield interest + principal, interest, balance


def simulate(p: BuyVsRentParams, months: int) -> list[dict]:
    """Return the position of both households at each month end.

    Both spend the same: whoever has the lower cost in a month invests
    the difference. The renter also invests the buyer's upfront cash.
    """
    _validate(p)
    net_return = p.investment_return
    if net_return > 0:
        net_return *= 1.0 - p.investment_tax
    investing = (1.0 + net_return) ** (1 / 12)
    appreciation = (1.0 + p.price_growth) ** (1 / 12)

    home = p.mortgage.property_price
    owner_savings = 0.0
    renter_savings = p.upfront_cash - p.rental_deposit
    rent = p.monthly_rent

    def position(month, balance, owner_cost, renter_cost):
        return {
            "month": month,
            "home_value": home,
            "loan_balance": balance,
            "owner_cost": owner_cost,
            "renter_cost": renter_cost,
            "owner_savings": owner_savings,
            "buy_wealth": (
                home * (1.0 - p.selling_cost_rate)
                - balance + owner_savings
            ),
            "rent_wealth": renter_savings + p.rental_deposit,
        }

    rows = [position(0, p.mortgage.loan_amount, 0.0, 0.0)]
    for month, (payment, interest, balance) in enumerate(
        _loan_payments(p, months), start=1
    ):
        if month > 1 and month % 12 == 1:
            rent *= 1.0 + p.rent_growth
        owner_cost = (
            payment
            - interest * p.interest_tax_relief
            + home * p.owner_cost_rate / 12
        )
        renter_cost = rent + p.renter_monthly_costs
        difference = owner_cost - renter_cost

        owner_savings = owner_savings * investing + max(-difference, 0.0)
        renter_savings = renter_savings * investing + max(difference, 0.0)
        home *= appreciation
        rows.append(position(month, balance, owner_cost, renter_cost))
    return rows


def buying_advantage(p: BuyVsRentParams) -> float:
    """Extra wealth from buying at the end of the stay (may be < 0)."""
    last = simulate(p, p.horizon_years * 12)[-1]
    return last["buy_wealth"] - last["rent_wealth"]


def break_even_rent(p: BuyVsRentParams) -> float | None:
    """Starting rent at which both options are equal.

    The advantage is linear in the rent, so two points are enough.
    Returns None when buying wins even with a free rental.
    """
    free = buying_advantage(replace(p, monthly_rent=0.0))
    if free >= 0:
        return None
    unit = max(p.monthly_rent, 1.0)
    slope = (buying_advantage(replace(p, monthly_rent=unit)) - free) / unit
    return -free / slope


def _with_rate(p: BuyVsRentParams, rate: float) -> BuyVsRentParams:
    return replace(p, mortgage=replace(p.mortgage, annual_rate=rate))


def break_even_rate(p: BuyVsRentParams) -> float | None:
    """Mortgage rate above which renting wins, if there is one."""
    def advantage(rate: float) -> float:
        return buying_advantage(_with_rate(p, rate))

    if advantage(0.0) <= 0 or advantage(MAX_ANNUAL_RATE) >= 0:
        return None
    return float(brentq(advantage, 0.0, MAX_ANNUAL_RATE, xtol=1e-8))


def _sensitivity(p: BuyVsRentParams, base: float, change) -> dict:
    """Advantage for home price growth against one other assumption."""
    rows = [base + s for s in SHIFTS]
    columns = [p.price_growth + s for s in SHIFTS]
    deflator = (1.0 + p.inflation) ** -p.horizon_years
    return {
        "columns": columns,
        "rows": [
            {
                "value": value,
                "advantages": [
                    float(deflator * buying_advantage(
                        replace(change(value), price_growth=growth)
                    ))
                    for growth in columns
                ],
            }
            for value in rows
        ],
    }


def compare_buy_and_rent(p: BuyVsRentParams) -> dict:
    years = max(p.horizon_years, CHART_YEARS)
    path = simulate(p, years * 12)
    end = path[p.horizon_years * 12]

    def today(amount: float, month: int) -> float:
        return float(amount / (1.0 + p.inflation) ** (month / 12))

    last = end["month"]
    break_even = next(
        (
            row["month"] for row in path[1:]
            if row["buy_wealth"] >= row["rent_wealth"]
        ),
        None,
    )

    # Rates below zero are not valid for a mortgage: move the grid up.
    rate = max(p.mortgage.annual_rate, 0.02)
    rate = min(rate, MAX_ANNUAL_RATE - 0.02)

    return {
        "results": {
            "advantage": today(end["buy_wealth"] - end["rent_wealth"], last),
            "buy_wealth": today(end["buy_wealth"], last),
            "rent_wealth": today(end["rent_wealth"], last),
            "home_value": today(end["home_value"], last),
            "selling_costs": today(
                end["home_value"] * p.selling_cost_rate, last
            ),
            "loan_balance": today(end["loan_balance"], last),
            "owner_savings": today(end["owner_savings"], last),
            "upfront_cash": float(p.upfront_cash),
            "first_owner_cost": float(path[1]["owner_cost"]),
            "first_renter_cost": float(path[1]["renter_cost"]),
            "break_even_months": break_even,
            "break_even_rent": break_even_rent(p),
            "break_even_rate": break_even_rate(p),
        },
        "chart_years": years,
        "yearly": [
            {
                "year": row["month"] // 12,
                **{
                    key: today(row[key], row["month"])
                    for key in (
                        "home_value", "loan_balance",
                        "buy_wealth", "rent_wealth",
                    )
                },
            }
            for row in path[::12]
        ],
        "sensitivity": {
            "investment_return": _sensitivity(
                p,
                p.investment_return,
                lambda value: replace(p, investment_return=value),
            ),
            "mortgage_rate": _sensitivity(
                p, rate, lambda value: _with_rate(p, max(value, 0.0))
            ),
        },
    }
