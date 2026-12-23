from dataclasses import replace
from math import exp

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .bonds import BondParams, price_bond
from .curves import ZeroCurve
from .swaps import (
    SwapParams,
    fixed_leg,
    floating_leg,
    price_swap,
    swap_curve_shifts,
    swap_npv,
)


class SwapTests(SimpleTestCase):

    def setUp(self):
        self.curve = ZeroCurve((1, 5, 10), (0.02, 0.03, 0.035))
        self.params = SwapParams(1_000_000, 0.03, 5, 1, 2, "payer")

    def test_flat_curve_par_rate(self):
        # Annual par rate on a flat continuous curve is exp(r) - 1.
        result = price_swap(self.params, ZeroCurve((1,), (0.03,)))
        self.assertAlmostEqual(result["par_rate"], exp(0.03) - 1, places=12)

    def test_npv_is_zero_at_par(self):
        par = price_swap(self.params, self.curve)["par_rate"]
        at_par = replace(self.params, fixed_rate=par)
        self.assertAlmostEqual(swap_npv(at_par, self.curve), 0, places=6)

    def test_payer_and_receiver_are_opposite(self):
        receiver = replace(self.params, position="receiver")
        payer = price_swap(self.params, self.curve)
        other = price_swap(receiver, self.curve)
        self.assertAlmostEqual(payer["npv"], -other["npv"], places=6)
        self.assertAlmostEqual(payer["dv01"], -other["dv01"], places=6)
        self.assertGreater(payer["dv01"], 0)

    def test_receiver_matches_bond_minus_par_floater(self):
        receiver = replace(self.params, position="receiver")
        bond = price_bond(BondParams(1_000_000, 0.03, 5, 1), self.curve)
        self.assertAlmostEqual(
            swap_npv(receiver, self.curve),
            bond["dirty_price"] - 1_000_000,
            places=5,
        )

    def test_legs_add_up_to_npv(self):
        for maturity in (5, 4.3, 0.1):
            with self.subTest(maturity=maturity):
                params = replace(self.params, maturity=maturity)
                fixed = sum(
                    r["present_value"] for r in fixed_leg(params, self.curve)
                )
                floating = sum(
                    r["present_value"]
                    for r in floating_leg(params, self.curve)
                )
                self.assertAlmostEqual(
                    floating - fixed, swap_npv(params, self.curve), places=5
                )

    def test_curve_shifts(self):
        shifts = swap_curve_shifts(self.params, self.curve)
        values = [row["npv"] for row in shifts]
        self.assertEqual(shifts[30]["shift_bp"], 0)
        self.assertAlmostEqual(
            values[30], swap_npv(self.params, self.curve)
        )
        self.assertEqual(values, sorted(values))


class SwapApiTests(SimpleTestCase):

    payload = {
        "notional": 1_000_000,
        "fixed_rate": 0.03,
        "maturity": 5,
        "fixed_frequency": 1,
        "floating_frequency": 4,
        "position": "receiver",
        "curve": [
            {"maturity": 1, "rate": 0.025},
            {"maturity": 10, "rate": 0.035},
        ],
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/swaps/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["position"], "receiver")
        self.assertEqual(len(response.data["fixed_leg"]), 5)
        self.assertEqual(len(response.data["floating_leg"]), 20)

    def test_invalid_requests(self):
        for changes in (
            {"curve": []},
            {"curve": [{"maturity": 1, "rate": 0.02}] * 2},
            {"position": "both"},
            {"floating_frequency": 3},
            {"notional": -1},
            {"fixed_rate": "nan"},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
