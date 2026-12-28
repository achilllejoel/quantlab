import json
from datetime import date, datetime, timedelta
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.error import HTTPError

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from . import views
from .market_data import (
    CURVE_SERIES,
    ECB_TIME,
    MarketDataUnavailable,
    MarketRatesCache,
    download,
    expected_curve_date,
    fetch_market_rates,
    parse_observations,
)


HEADER = "KEY,FREQ,TIME_PERIOD,OBS_VALUE\n"


def curve_rows(day, level, series=CURVE_SERIES):
    return "".join(
        f"YC.B.U2.EUR.4F.G_N_A.SV_C_YM.{name},B,{day},{level + t / 100}\n"
        for name, t in CURVE_SERIES.items() if name in series
    )


def fake_ecb(path, **params):
    if path.startswith("YC/"):
        return (
            HEADER
            + curve_rows("2025-12-22", 1)
            + curve_rows("2026-11-23", 2)
            + curve_rows("2026-12-23", 3)
            # An incomplete day must be ignored.
            + curve_rows("2026-12-24", 9, series=("SR_1Y", "SR_2Y"))
        )
    if path.startswith("EST/"):
        return HEADER + "EST.B.EU000A2X2A25.WT,B,2026-12-23,2.5\n"
    raise OSError("not reachable")


def at_once(job):
    job()


def moment(*parts):
    return datetime(*parts, tzinfo=ECB_TIME)


class EcbReadingTests(SimpleTestCase):

    def test_parsing_skips_empty_and_absurd_values(self):
        text = (
            HEADER
            + "YC.A.SR_1Y,B,2026-12-23,2.5\n"
            + "YC.A.SR_2Y,B,2026-12-23,\n"
            + "YC.A.SR_3Y,B,2026-12-23,NaN\n"
            + "YC.A.SR_5Y,B,2026-12-23,900\n"
        )
        self.assertEqual(
            parse_observations(text), [("SR_1Y", date(2026, 12, 23), 0.025)]
        )

    def test_curves_and_policy_rates(self):
        data = fetch_market_rates(date(2026, 12, 28), get=fake_ecb)
        curves = data["curves"]
        self.assertEqual(curves["latest"]["date"], "2026-12-23")
        self.assertEqual(curves["month_ago"]["date"], "2026-11-23")
        self.assertEqual(curves["year_ago"]["date"], "2025-12-22")
        self.assertEqual(len(curves["latest"]["points"]), len(CURVE_SERIES))
        ten_years = next(
            p for p in curves["latest"]["points"] if p["maturity"] == 10
        )
        self.assertAlmostEqual(ten_years["rate"], 0.031)
        self.assertAlmostEqual(data["policy_rates"]["estr"]["rate"], 0.025)
        self.assertIsNone(data["policy_rates"]["deposit_facility"])

    def test_no_complete_curve(self):
        with self.assertRaises(MarketDataUnavailable):
            fetch_market_rates(date(2026, 12, 28), get=lambda *a, **k: HEADER)

    def test_expected_date(self):
        for now, expected in (
            (moment(2026, 12, 29, 9), date(2026, 12, 25)),   # Tue morning
            (moment(2026, 12, 29, 13), date(2026, 12, 28)),  # Tue afternoon
            (moment(2026, 12, 28, 13), date(2026, 12, 25)),  # Monday
            (moment(2026, 12, 27, 13), date(2026, 12, 24)),  # Sunday
        ):
            with self.subTest(now=now):
                self.assertEqual(expected_curve_date(now), expected)


class CacheTests(SimpleTestCase):

    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.snapshot = Path(folder.name) / "snapshot.json"
        self.calls = 0
        self.fail = False
        self.curve_date = "2026-12-28"
        self.cache = MarketRatesCache(
            self.fetch, self.snapshot, start=at_once
        )

    def fetch(self, today):
        self.calls += 1
        if self.fail:
            raise OSError("not reachable")
        return {"curves": {"latest": {"date": self.curve_date}}}

    def test_one_read_per_publication(self):
        start = moment(2026, 12, 29, 13)
        for hours in (0, 1, 5, 20):
            self.cache.get(start + timedelta(hours=hours))
        self.assertEqual(self.calls, 1)
        self.cache.get(moment(2026, 12, 30, 13))
        self.assertEqual(self.calls, 2)

    def test_late_publication_is_retried_slowly(self):
        self.curve_date = "2026-12-23"
        start = moment(2026, 12, 29, 13)
        for minutes in (0, 5, 20, 31):
            self.cache.get(start + timedelta(minutes=minutes))
        self.assertEqual(self.calls, 2)

    def test_failure_keeps_the_last_rates(self):
        first = self.cache.get(moment(2026, 12, 29, 13))
        self.fail = True
        self.assertEqual(self.cache.get(moment(2026, 12, 30, 13)), first)

    def test_failure_at_start_uses_the_snapshot(self):
        self.fail = True
        now = moment(2026, 12, 29, 13)
        with self.assertRaises(MarketDataUnavailable):
            self.cache.get(now)

        saved = {"curves": {"latest": {"date": "2026-12-20"}}}
        self.snapshot.write_text(json.dumps(saved), encoding="utf-8")
        self.assertEqual(self.cache.get(now + timedelta(hours=1)), saved)

        # Once the ECB answers again, the snapshot is replaced.
        self.fail = False
        fresh = self.cache.get(now + timedelta(hours=2))
        self.assertEqual(fresh["curves"]["latest"]["date"], "2026-12-28")

    def test_visitors_never_wait_for_the_ecb(self):
        saved = {"curves": {"latest": {"date": "2026-12-20"}}}
        self.snapshot.write_text(json.dumps(saved), encoding="utf-8")
        waiting = []
        cache = MarketRatesCache(self.fetch, self.snapshot, waiting.append)
        now = moment(2026, 12, 29, 13)

        # The slow read has started but not finished.
        self.assertEqual(cache.get(now), saved)
        self.assertEqual(cache.get(now + timedelta(hours=1)), saved)
        self.assertEqual(len(waiting), 1)

        waiting.pop()()
        fresh = cache.get(now + timedelta(hours=2))
        self.assertEqual(fresh["curves"]["latest"]["date"], "2026-12-28")


class DownloadTests(SimpleTestCase):

    def download(self, *answers):
        with (
            patch("pricing.market_data.sleep"),
            patch(
                "pricing.market_data.urlopen", side_effect=answers
            ) as opened,
        ):
            try:
                return download("EXR/X", lastNObservations=1), opened
            except OSError as exc:
                return exc, opened

    def test_timeout_is_tried_again(self):
        text, opened = self.download(TimeoutError(), BytesIO(b"KEY"))
        self.assertEqual(text, "KEY")
        self.assertEqual(opened.call_count, 2)

    def test_gives_up_after_three_attempts(self):
        error, opened = self.download(*[TimeoutError()] * 3)
        self.assertIsInstance(error, TimeoutError)
        self.assertEqual(opened.call_count, 3)

    def test_wrong_request_is_not_repeated(self):
        wrong = HTTPError("url", 404, "Not found", None, None)
        error, opened = self.download(wrong)
        self.assertIs(error, wrong)
        self.assertEqual(opened.call_count, 1)


class MarketRatesApiTests(SimpleTestCase):

    def get(self, cache):
        with patch.object(views, "market_rates", cache):
            return APIClient().get("/api/pricing/market-rates/")

    def test_valid_request(self):
        cache = MarketRatesCache(
            lambda today: fetch_market_rates(today, get=fake_ecb),
            Path("missing.json"),
            start=at_once,
        )
        response = self.get(cache)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["source"], "ECB statistics")

    def test_unavailable(self):
        def fail(today):
            raise OSError("not reachable")

        response = self.get(MarketRatesCache(
            fail, Path("missing.json"), start=at_once
        ))
        self.assertEqual(response.status_code, 503)
