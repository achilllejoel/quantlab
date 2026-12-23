from math import exp, log

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .bonds import BondParams, bond_cash_flows, bond_curve_shifts, price_bond
from .curves import ZeroCurve


class ZeroCurveTests(SimpleTestCase):

    def test_interpolation_and_flat_ends(self):
        curve = ZeroCurve.from_points([(5, 0.04), (1, 0.02)])
        self.assertAlmostEqual(curve.zero_rate(0.5), 0.02)
        self.assertAlmostEqual(curve.zero_rate(3), 0.03)
        self.assertAlmostEqual(curve.zero_rate(10), 0.04)
        self.assertAlmostEqual(curve.discount_factor(3), exp(-0.09))

    def test_duplicate_maturity(self):
        with self.assertRaises(ValueError):
            ZeroCurve.from_points([(1, 0.02), (1, 0.03)])


class BondTests(SimpleTestCase):

    def test_par_bond(self):
        # A 5% semiannual bond yielding 5% is worth its face value.
        curve = ZeroCurve((1,), (2 * log(1.025),))
        result = price_bond(BondParams(100, 0.05, 10, 2), curve)
        self.assertAlmostEqual(result["clean_price"], 100, places=8)
        self.assertAlmostEqual(result["yield_to_maturity"], 0.05, places=10)
        self.assertAlmostEqual(result["accrued_interest"], 0, places=8)
        # Closed form for a par bond: (1 - (1 + y/2)^-20) / y
        self.assertAlmostEqual(
            result["modified_duration"],
            (1 - 1.025**-20) / 0.05,
            places=8,
        )

    def test_zero_coupon_bond(self):
        curve = ZeroCurve((1, 10), (0.02, 0.04))
        result = price_bond(BondParams(1000, 0, 10, 1), curve)
        self.assertAlmostEqual(
            result["clean_price"], 1000 * exp(-0.4), places=8
        )
        self.assertAlmostEqual(result["macaulay_duration"], 10, places=8)

    def test_risk_measures_match_repricing(self):
        params = BondParams(100, 0.04, 7.3, 2)
        curve = ZeroCurve((1,), (0.035,))
        base = price_bond(params, curve)
        y, h = base["yield_to_maturity"], 1e-4

        def dirty(rate):
            flat = ZeroCurve((1,), (2 * log(1 + rate / 2),))
            return price_bond(params, flat)["dirty_price"]

        p0, up, down = dirty(y), dirty(y + h), dirty(y - h)
        self.assertAlmostEqual(
            base["modified_duration"], (down - up) / (2 * h * p0), places=5
        )
        self.assertAlmostEqual(
            base["convexity"], (up + down - 2 * p0) / (h * h * p0), places=3
        )

    def test_short_first_period(self):
        params = BondParams(100, 0.06, 1.25, 2)
        times = [t for t, _ in bond_cash_flows(params)]
        self.assertEqual(times, [0.25, 0.75, 1.25])
        result = price_bond(params, ZeroCurve((1,), (0.05,)))
        self.assertAlmostEqual(result["accrued_interest"], 1.5)
        self.assertAlmostEqual(
            result["dirty_price"] - result["clean_price"], 1.5
        )

    def test_curve_shifts(self):
        params = BondParams(100, 0.04, 5, 1)
        curve = ZeroCurve((1, 5), (0.02, 0.03))
        shifts = bond_curve_shifts(params, curve)
        prices = [row["clean_price"] for row in shifts]
        self.assertEqual(shifts[30]["shift_bp"], 0)
        self.assertAlmostEqual(
            prices[30], price_bond(params, curve)["clean_price"]
        )
        self.assertEqual(prices, sorted(prices, reverse=True))


class BondApiTests(SimpleTestCase):

    payload = {
        "face_value": 100,
        "coupon_rate": 0.04,
        "maturity": 10,
        "frequency": 2,
        "curve": [
            {"maturity": 10, "rate": 0.035},
            {"maturity": 1, "rate": 0.025},
        ],
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/bonds/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["cash_flows"]), 20)
        self.assertAlmostEqual(
            sum(r["present_value"] for r in response.data["cash_flows"]),
            response.data["results"]["dirty_price"],
        )

    def test_invalid_requests(self):
        for changes in (
            {"curve": []},
            {"curve": [{"maturity": 1, "rate": 0.02}] * 2},
            {"curve": [{"maturity": 1, "rate": "nan"}]},
            {"frequency": 3},
            {"maturity": 0},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
