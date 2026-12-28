"""Euro rates from the ECB, read rarely and kept in memory.

Everything that knows about the ECB is in this file, so another source
or a database can replace it without touching the rest.
"""

import csv
import io
import json
import logging
from datetime import date, datetime, time, timedelta
from http.client import HTTPException
from math import isfinite
from pathlib import Path
from threading import Lock, Thread
from time import sleep
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo


logger = logging.getLogger(__name__)

API_URL = "https://data-api.ecb.europa.eu/service/data"
SOURCE = "ECB statistics"
# The ECB can take over a minute to answer a request it has not seen
# recently, and often succeeds on the next try.
TIMEOUT_SECONDS = 120
ATTEMPTS = 3
PAUSE_SECONDS = 5
SNAPSHOT_PATH = Path(__file__).with_name("ecb_snapshot.json")

# Euro area AAA government bonds, spot rates, continuous compounding.
CURVE_KEY = "YC/B.U2.EUR.4F.G_N_A.SV_C_YM."
CURVE_SERIES = {
    "SR_3M": 0.25,
    "SR_6M": 0.5,
    "SR_1Y": 1.0,
    "SR_2Y": 2.0,
    "SR_3Y": 3.0,
    "SR_5Y": 5.0,
    "SR_7Y": 7.0,
    "SR_10Y": 10.0,
    "SR_15Y": 15.0,
    "SR_20Y": 20.0,
    "SR_30Y": 30.0,
}
POLICY_SERIES = {
    "estr": "EST/B.EU000A2X2A25.WT",
    "deposit_facility": "FM/D.U2.EUR.4F.KR.DFR.LEV",
}

ECB_TIME = ZoneInfo("Europe/Berlin")
# The curve of one business day comes out at noon on the next one.
PUBLICATION_TIME = time(12, 15)
RETRY_AFTER = timedelta(minutes=30)
READ_ERRORS = (OSError, ValueError, HTTPException)


class MarketDataUnavailable(Exception):
    pass


def download(path: str, **params) -> str:
    query = "&".join(f"{name}={value}" for name, value in params.items())
    request = Request(
        f"{API_URL}/{path}?format=csvdata&detail=dataonly&{query}",
        headers={"Accept": "text/csv", "User-Agent": "QuantLab"},
    )
    for attempt in range(1, ATTEMPTS + 1):
        try:
            with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                return response.read().decode("utf-8-sig")
        except (OSError, HTTPException) as exc:
            # Trying again cannot fix a wrong request.
            wrong = isinstance(exc, HTTPError) and exc.code < 500
            if attempt == ATTEMPTS or (wrong and exc.code != 429):
                raise
            logger.info("ECB attempt %d failed: %s", attempt, exc)
            sleep(PAUSE_SECONDS)
    raise AssertionError("the last attempt returns or raises")


def parse_observations(text: str) -> list[tuple[str, date, float]]:
    """Return (series, date, rate) rows, with rates as fractions."""
    rows = []
    for row in csv.DictReader(io.StringIO(text)):
        try:
            value = float(row["OBS_VALUE"])
            day = date.fromisoformat(row["TIME_PERIOD"])
            series = row["KEY"].rsplit(".", 1)[-1]
        except (KeyError, TypeError, ValueError):
            continue  # days without a value are left empty by the ECB
        if isfinite(value) and -10 < value < 50:
            rows.append((series, day, value / 100))
    return rows


def _curve_on_or_before(curves: dict, day: date) -> dict | None:
    days = [d for d in curves if d <= day]
    if not days:
        return None
    found = max(days)
    return {
        "date": found.isoformat(),
        "points": [
            {"maturity": maturity, "rate": curves[found][series]}
            for series, maturity in CURVE_SERIES.items()
        ],
    }


def _months_before(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 - months
    year, month = divmod(index, 12)
    for last in (day.day, 30, 29, 28):
        try:
            return date(year, month + 1, min(day.day, last))
        except ValueError:
            continue
    raise AssertionError("every month has a 28th day")


def fetch_market_rates(today: date, get=download) -> dict:
    """Read the ECB once: today's curve, older ones and policy rates."""
    text = get(
        CURVE_KEY + "+".join(CURVE_SERIES),
        startPeriod=(today - timedelta(days=385)).isoformat(),
    )
    by_day: dict[date, dict[str, float]] = {}
    for series, day, rate in parse_observations(text):
        by_day.setdefault(day, {})[series] = rate
    curves = {
        day: rates for day, rates in by_day.items()
        if all(series in rates for series in CURVE_SERIES)
    }
    if not curves:
        raise MarketDataUnavailable("The ECB returned no complete curve")

    latest = max(curves)
    data = {
        "source": SOURCE,
        "curves": {
            "latest": _curve_on_or_before(curves, latest),
            "month_ago": _curve_on_or_before(
                curves, _months_before(latest, 1)
            ),
            "year_ago": _curve_on_or_before(
                curves, _months_before(latest, 12)
            ),
        },
        "policy_rates": {},
    }

    for name, key in POLICY_SERIES.items():
        # The curve is still useful when one of these is missing.
        try:
            rows = parse_observations(get(key, lastNObservations=1))
            _, day, rate = max(rows, key=lambda row: row[1])
            data["policy_rates"][name] = {
                "date": day.isoformat(), "rate": rate
            }
        except READ_ERRORS as exc:
            logger.warning("ECB rate %s not available: %s", name, exc)
            data["policy_rates"][name] = None
    return data


def expected_curve_date(now: datetime) -> date:
    """Latest business day whose curve should be out (holidays aside)."""
    local = now.astimezone(ECB_TIME)

    def previous_business_day(day: date) -> date:
        day -= timedelta(days=1)
        while day.weekday() >= 5:
            day -= timedelta(days=1)
        return day

    release = local.date()
    if release.weekday() >= 5 or local.time() < PUBLICATION_TIME:
        release = previous_business_day(release)
    return previous_business_day(release)


def _start_in_background(job) -> None:
    Thread(target=job, name="ecb-rates", daemon=True).start()


class MarketRatesCache:
    """Reads the ECB only when a newer curve should be available.

    The ECB can be very slow, so it is read in the background and
    visitors get the last known rates at once, with their date. The
    backup copy is used until the first read succeeds.
    """

    def __init__(
        self,
        fetch=fetch_market_rates,
        snapshot=SNAPSHOT_PATH,
        start=_start_in_background,
    ):
        self._fetch = fetch
        self._snapshot = snapshot
        self._start = start
        self._data: dict | None = None
        self._last_attempt: datetime | None = None
        self._reading = False
        self._lock = Lock()

    def _is_due(self, now: datetime) -> bool:
        if self._reading:
            return False
        if self._last_attempt and now - self._last_attempt < RETRY_AFTER:
            return False
        if self._data is None:
            return True
        known = date.fromisoformat(self._data["curves"]["latest"]["date"])
        return known < expected_curve_date(now)

    def _load_snapshot(self) -> dict | None:
        try:
            return json.loads(self._snapshot.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def _refresh(self, today: date) -> None:
        try:
            self._data = self._fetch(today)
        except (*READ_ERRORS, MarketDataUnavailable) as exc:
            logger.warning("ECB rates not refreshed: %s", exc)
        finally:
            self._reading = False

    def get(self, now: datetime | None = None) -> dict:
        now = now or datetime.now(ECB_TIME)

        with self._lock:
            if self._data is None:
                self._data = self._load_snapshot()
            due = self._is_due(now)
            if due:
                self._reading = True
                self._last_attempt = now
        if due:
            today = now.astimezone(ECB_TIME).date()
            self._start(lambda: self._refresh(today))

        if self._data is None:
            raise MarketDataUnavailable(
                "The ECB rates are still loading. "
                "Please try again in a minute or two."
            )
        return self._data


market_rates = MarketRatesCache()
