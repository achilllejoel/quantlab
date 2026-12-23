from dataclasses import replace
from math import exp, pi, sqrt

import numpy as np
from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .curves import ZeroCurve
from .cva import CreditParams, cumulative_credit_charge, swap_cva
from .exposure import simulate_swap
from .hull_white import HullWhite
from .swaps import SwapParams


class CreditTests(SimpleTestCase):

    def test_default_probability(self):
        credit = CreditParams(0.012, 0.4)
        self.assertAlmostEqual(credit.hazard_rate, 0.02)
        self.assertAlmostEqual(
            float(credit.default_probability(5)), 1 - exp(-0.1)
        )

    def test_constant_exposure(self):
        # Loss = (1 - recovery) * exposure * default probability.
        times = np.linspace(0, 5, 7)
        charge = cumulative_credit_charge(
            times, np.full(7, 100.0), CreditParams(0.012, 0.4)
        )
        self.assertAlmostEqual(charge[-1], 0.6 * 100 * (1 - exp(-0.1)))

    def test_invalid_credit(self):
        for spread, recovery in ((-0.01, 0.4), (0.01, 1), (0.01, -0.1)):
            with self.subTest(spread=spread, recovery=recovery):
                with self.assertRaises(ValueError):
                    CreditParams(spread, recovery)


class DiscountingTests(SimpleTestCase):

    def test_paths_reprice_the_curve(self):
        curve = ZeroCurve((1, 10), (0.02, 0.04))
        for reversion in (0, 0.001, 0.05, 0.5):
            with self.subTest(mean_reversion=reversion):
                model = HullWhite(curve, 0.01, reversion)
                x, discounts = model.simulate_with_discounts(
                    [0.01, 1, 5, 10], 20_000, seed=3
                )
                for i, t in enumerate((0.01, 1, 5, 10)):
                    df = curve.discount_factor(t)
                    self.assertAlmostEqual(
                        discounts[i].mean() / df, 1, delta=0.005
                    )
                # A 5-year bond bought in 5 years is worth P(0, 10) today.
                bond = model.discount_factors(5, [10], x[2])[0]
                self.assertAlmostEqual(
                    (discounts[2] * bond).mean() / curve.discount_factor(10),
                    1,
                    delta=0.005,
                )


class SwapCvaTests(SimpleTestCase):

    def setUp(self):
        self.curve = ZeroCurve((1, 5, 10), (0.02, 0.03, 0.035))
        self.params = SwapParams(1_000_000, 0.03, 5, 1, 2, "payer")
        self.credit = CreditParams(0.015, 0.4)

    def test_discounted_exposure_matches_integration(self):
        # At a reset date the discounted expected exposure is a European
        # swaption, priced here by integrating over one normal variable.
        model = HullWhite(self.curve, 0.01, 0.05)
        times, values, discounts = simulate_swap(self.params, model, 10_000)
        z = np.linspace(-8, 8, 4001)
        density = np.exp(-z * z / 2) / sqrt(2 * pi) * (z[1] - z[0])
        for t in (1, 2, 4):
            with self.subTest(time=t):
                i = int(np.argmin(np.abs(np.asarray(times) - t)))
                bonds = model.discount_factors(
                    t, list(range(t + 1, 6)), sqrt(model.variance(t)) * z
                )
                value = 1_000_000 * (1 - bonds[-1] - 0.03 * bonds.sum(axis=0))
                swaption = self.curve.discount_factor(t) * float(
                    np.sum(density * np.maximum(value, 0))
                )
                simulated = (discounts[i] * np.maximum(values[i], 0)).mean()
                self.assertAlmostEqual(simulated / swaption, 1, delta=0.03)

    def test_no_credit_risk(self):
        results = swap_cva(
            self.params, self.curve, CreditParams(0), paths=1000
        )["results"]
        self.assertEqual(results["cva"], 0)
        self.assertEqual(results["dva"], 0)
        self.assertAlmostEqual(results["adjusted_value"], results["npv"])

    def test_dva_mirrors_the_other_side(self):
        other = CreditParams(0.005, 0.3)
        ours = swap_cva(
            self.params, self.curve, self.credit, other, paths=1000
        )["results"]
        theirs = swap_cva(
            replace(self.params, position="receiver"),
            self.curve, other, self.credit, paths=1000,
        )["results"]
        self.assertAlmostEqual(ours["cva"], theirs["dva"], places=6)
        self.assertAlmostEqual(ours["dva"], theirs["cva"], places=6)
        self.assertAlmostEqual(
            ours["adjusted_value"], -theirs["adjusted_value"], places=6
        )

    def test_yearly_rows_add_up(self):
        for maturity in (5, 4.3, 0.5):
            with self.subTest(maturity=maturity):
                out = swap_cva(
                    replace(self.params, maturity=maturity),
                    self.curve, self.credit, paths=1000,
                )
                self.assertAlmostEqual(
                    sum(r["cva"] for r in out["yearly"]),
                    out["results"]["cva"],
                )
                self.assertAlmostEqual(
                    sum(r["default_probability"] for r in out["yearly"]),
                    out["results"]["default_probability"],
                )

    def test_spread_curve(self):
        out = swap_cva(self.params, self.curve, self.credit, paths=1000)
        points = {r["spread_bp"]: r["cva"] for r in out["spread_curve"]}
        self.assertEqual(points[0], 0)
        self.assertAlmostEqual(points[150], out["results"]["cva"])
        values = list(points.values())
        self.assertEqual(values, sorted(values))


class SwapCvaApiTests(SimpleTestCase):

    payload = {
        "notional": 1_000_000,
        "fixed_rate": 0.03,
        "maturity": 5,
        "curve": [{"maturity": 1, "rate": 0.03}],
        "paths": 1000,
        "counterparty_spread": 0.015,
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/swaps/cva/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertGreater(response.data["results"]["cva"], 0)
        self.assertEqual(response.data["results"]["dva"], 0)
        self.assertEqual(len(response.data["yearly"]), 5)

    def test_invalid_requests(self):
        for changes in (
            {"counterparty_spread": -0.01},
            {"counterparty_spread": "nan"},
            {"counterparty_recovery": 1},
            {"own_spread": 2},
            {"maturity": 31},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
