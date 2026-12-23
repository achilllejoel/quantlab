from dataclasses import replace

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .mortgage import (
    MortgageParams,
    monthly_payment,
    price_mortgage,
    repayment_schedule,
)


class MortgageTests(SimpleTestCase):

    def setUp(self):
        self.params = MortgageParams(250_000, 50_000, 0.06, 360)

    def test_known_payment(self):
        # Standard textbook value: 200,000 at 6% over 30 years.
        self.assertAlmostEqual(
            monthly_payment(self.params), 1199.10, places=2
        )

    def test_payments_discount_to_the_loan(self):
        for extra in (0, 300):
            with self.subTest(extra=extra):
                rows = repayment_schedule(self.params, extra)
                value = sum(
                    r["payment"] / 1.005 ** r["month"] for r in rows
                )
                self.assertAlmostEqual(value, 200_000, places=4)
                self.assertEqual(rows[-1]["balance"], 0)

    def test_zero_rate(self):
        params = MortgageParams(120_000, 0, 0, 120)
        results = price_mortgage(params)["results"]
        self.assertAlmostEqual(results["monthly_payment"], 1000)
        self.assertEqual(results["total_interest"], 0)
        self.assertEqual(results["months_to_repay"], 120)

    def test_no_extra_payment_runs_to_term(self):
        results = price_mortgage(self.params)["results"]
        self.assertEqual(results["months_to_repay"], 360)
        self.assertEqual(results["months_saved"], 0)
        self.assertAlmostEqual(results["interest_saved"], 0)
        self.assertAlmostEqual(results["loan_to_value"], 0.8)

    def test_extra_payment_shortens_the_loan(self):
        results = price_mortgage(
            replace(self.params, extra_payment=300)
        )["results"]
        self.assertEqual(
            results["months_to_repay"] + results["months_saved"], 360
        )
        self.assertGreater(results["months_saved"], 0)
        self.assertAlmostEqual(
            results["total_interest"] + results["interest_saved"],
            price_mortgage(self.params)["results"]["total_interest"],
            places=6,
        )

    def test_extra_payment_larger_than_the_loan(self):
        out = price_mortgage(replace(self.params, extra_payment=500_000))
        self.assertEqual(out["results"]["months_to_repay"], 1)
        self.assertAlmostEqual(out["monthly"][0]["payment"], 201_000)

    def test_tables_agree(self):
        for term in (360, 30, 5):
            with self.subTest(term=term):
                out = price_mortgage(replace(self.params, term_months=term))
                self.assertAlmostEqual(
                    sum(r["principal"] for r in out["yearly"]),
                    200_000,
                    places=5,
                )
                self.assertAlmostEqual(
                    sum(r["payment"] for r in out["yearly"]),
                    out["results"]["total_paid"],
                    places=5,
                )
                self.assertEqual(out["balances"][-1]["balance"], 0)
                self.assertAlmostEqual(
                    out["balances"][-1]["year"], term / 12
                )


class MortgageApiTests(SimpleTestCase):

    payload = {
        "property_price": 300_000,
        "down_payment": 60_000,
        "annual_rate": 0.035,
        "term_months": 300,
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/mortgage/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"]["loan_amount"], 240_000)
        self.assertEqual(len(response.data["monthly"]), 300)
        self.assertEqual(len(response.data["yearly"]), 25)

    def test_invalid_requests(self):
        for changes in (
            {"down_payment": 300_000},
            {"annual_rate": -0.01},
            {"annual_rate": 0.31},
            {"annual_rate": "nan"},
            {"term_months": 0},
            {"term_months": 601},
            {"extra_payment": -1},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
