from math import ceil


def payment_times(maturity: float, frequency: int) -> list[float]:
    """Return payment times in years, counted back from maturity.

    The first period is shorter when maturity is not a whole
    number of periods.
    """
    # The tolerance absorbs rounding, e.g. 0.1 + 0.2 years.
    count = max(1, ceil(maturity * frequency - 1e-9))
    times = [
        maturity - (count - 1 - i) / frequency for i in range(count)
    ]
    times[-1] = maturity
    return times
