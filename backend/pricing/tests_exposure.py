from dataclasses import replace
from math import exp, pi, sqrt

import numpy as np
from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .curves import ZeroCurve
from .exposure import simulate_swap_values, swap_exposure
from .hull_white import HullWhite
from .swaps import SwapParams, swap_npv


class HullWhiteTests(SimpleTestCase):

    def test_state_moments(self):
        model = HullWhite(ZeroCurve((1,), (0.03,)), 0.01, 0.05)
        states = model.simulate([0.5, 2, 5], 40_000, seed=1)
        for i, t in enumerate((0.5, 2, 5)):
            self.assertAlmostEqual(states[i].mean(), model.mean(t), places=10)
            self.assertAlmostEqual(
                states[i].std() / sqrt(model.variance(t)), 1, delta=0.02
            )

    def test_reprices_the_curve(self):
        # Averaging exp(-integral of r) must give back the discount factor.
        curve = ZeroCurve((1, 5), (0.02, 0.03))
        model = HullWhite(curve, 0.01, 0.05)
        times = np.linspace(0, 5, 501)
        x = model.simulate(times, 20_000, seed=2)
        integral = ((x[1:] + x[:-1]) / 2 * 0.01).sum(axis=0)
        ratio = np.exp(-integral).mean()
        self.assertAlmostEqual(ratio, 1, delta=0.001)


class SwapExposureTests(SimpleTestCase):

    def setUp(self):
        self.curve = ZeroCurve((1, 5, 10), (0.02, 0.03, 0.035))
        self.params = SwapParams(1_000_000, 0.03, 5, 1, 2, "payer")

    def test_starts_at_npv_and_ends_at_zero(self):
        out = swap_exposure(self.params, self.curve, paths=1000)
        npv = swap_npv(self.params, self.curve)
        first, last = out["profile"][0], out["profile"][-1]
        self.assertAlmostEqual(out["results"]["npv"], npv)
        self.assertAlmostEqual(first["expected_exposure"], max(npv, 0))
        self.assertAlmostEqual(last["time"], 5)
        self.assertEqual(last["pfe"], 0)

    def test_no_volatility_gives_forward_value(self):
        out = swap_exposure(
            self.params, self.curve, volatility=0, paths=1000
        )
        row = next(r for r in out["profile"] if abs(r["time"] - 2) < 1e-9)
        df = self.curve.discount_factor
        expected = 1_000_000 * (
            1 - df(5) / df(2) - 0.03 * sum(df(t) / df(2) for t in (3, 4, 5))
        )
        self.assertAlmostEqual(
            row["expected_exposure"] + row["negative_exposure"],
            expected,
            places=5,
        )
        self.assertAlmostEqual(row["pfe"], max(expected, 0), places=5)

    def test_profile_matches_integration(self):
        # At a reset date the value depends on one normal variable, so
        # expected exposure and PFE can be computed without simulation.
        out = swap_exposure(
            self.params, self.curve, 0.01, 0.05, 0.95, paths=10_000
        )
        model = HullWhite(self.curve, 0.01, 0.05)
        z = np.linspace(-8, 8, 4001)
        density = np.exp(-z * z / 2) / sqrt(2 * pi) * (z[1] - z[0])
        for t in (1, 2, 4):
            with self.subTest(time=t):
                dates = list(range(t + 1, 6))

                def value(x):
                    bonds = model.discount_factors(t, dates, x)
                    return 1_000_000 * (
                        1 - bonds[-1] - 0.03 * bonds.sum(axis=0)
                    )

                deviation = sqrt(model.variance(t))
                expected = float(np.sum(density * np.maximum(
                    value(model.mean(t) + deviation * z), 0
                )))
                # A payer swap gains when x rises: use its 95% quantile.
                quantile = float(value(
                    np.array([model.mean(t) + 1.6448536 * deviation])
                )[0])
                row = next(
                    r for r in out["profile"] if abs(r["time"] - t) < 1e-9
                )
                self.assertAlmostEqual(
                    row["expected_exposure"] / expected, 1, delta=0.03
                )
                self.assertAlmostEqual(row["pfe"] / quantile, 1, delta=0.03)

    def test_payer_and_receiver_mirror_each_other(self):
        receiver = replace(self.params, position="receiver")
        a = swap_exposure(self.params, self.curve, paths=1000)["results"]
        b = swap_exposure(receiver, self.curve, paths=1000)["results"]
        self.assertAlmostEqual(
            a["expected_positive_exposure"],
            -b["expected_negative_exposure"],
            places=6,
        )

    def test_floating_coupon_in_progress_keeps_its_rate(self):
        # Just before the last payment only known cash flows remain.
        params = SwapParams(100, 0.03, 1, 1, 1, "payer")
        model = HullWhite(self.curve, 0.01, 0.05)
        times, values = simulate_swap_values(params, model, 1000)
        self.assertAlmostEqual(times[-2], 1 - 1 / 365)
        known = 100 * (1 / self.curve.discount_factor(1) - 1 - 0.03)
        # Discounting over one day moves the value very little.
        self.assertTrue(np.allclose(values[-2], known, rtol=0.01))

    def test_irregular_schedules(self):
        for maturity, fixed, floating in (
            (4.3, 1, 4), (4.3, 4, 1), (0.1, 1, 2), (30, 2, 4)
        ):
            with self.subTest(maturity=maturity):
                params = SwapParams(
                    100, 0.03, maturity, fixed, floating, "receiver"
                )
                out = swap_exposure(params, self.curve, paths=1000)
                for row in out["profile"]:
                    self.assertLessEqual(row["negative_exposure"], 0)
                    self.assertGreaterEqual(row["pfe"], 0)


class SwapExposureApiTests(SimpleTestCase):

    payload = {
        "notional": 1_000_000,
        "fixed_rate": 0.03,
        "maturity": 5,
        "curve": [{"maturity": 1, "rate": 0.03}],
        "paths": 1000,
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/swaps/exposure/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["confidence"], 0.95)
        self.assertGreater(response.data["results"]["peak_pfe"], 0)

    def test_invalid_requests(self):
        for changes in (
            {"maturity": 31},
            {"volatility": -0.01},
            {"volatility": "nan"},
            {"confidence": 1},
            {"paths": 1_000_000},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
