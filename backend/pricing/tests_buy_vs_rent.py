from dataclasses import replace

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from .buy_vs_rent import (
    BuyVsRentParams,
    break_even_rate,
    break_even_rent,
    buying_advantage,
    compare_buy_and_rent,
    simulate,
)
from .mortgage import MortgageParams, repayment_schedule


class BuyVsRentTests(SimpleTestCase):

    def setUp(self):
        self.loan = MortgageParams(300_000, 60_000, 0.035, 300)
        self.params = BuyVsRentParams(
            mortgage=self.loan,
            monthly_rent=1400,
            rent_growth=0.02,
            purchase_cost_rate=0.05,
            owner_cost_rate=0.015,
            price_growth=0.02,
            horizon_years=10,
            investment_return=0.04,
            selling_cost_rate=0.02,
        )

    def test_simple_case_by_hand(self):
        # No interest, growth or returns: 120,000 over 10 years is
        # 1,000 a month against a rent of 600.
        params = BuyVsRentParams(
            MortgageParams(150_000, 30_000, 0, 120),
            600, 0, 0.1, 0, 0, 10, 0,
        )
        last = simulate(params, 120)[-1]
        self.assertAlmostEqual(last["buy_wealth"], 150_000)
        # 30,000 + 15,000 upfront, plus 400 saved for 120 months.
        self.assertAlmostEqual(last["rent_wealth"], 93_000)

    def test_equal_cash_flows_discounting(self):
        # The advantage equals the future value of the cost differences,
        # plus the net sale proceeds, minus the invested upfront cash.
        rows = simulate(self.params, 120)
        i = 1.04 ** (1 / 12)
        future = sum(
            (r["renter_cost"] - r["owner_cost"]) * i ** (120 - r["month"])
            for r in rows[1:]
        )
        loan = repayment_schedule(self.loan)[119]["balance"]
        sale = 300_000 * 1.02**10 * 0.98 - loan
        self.assertAlmostEqual(
            buying_advantage(self.params),
            future + sale - 75_000 * 1.04**10,
            places=4,
        )

    def test_loan_matches_the_mortgage_tool(self):
        for extra in (0, 300):
            with self.subTest(extra=extra):
                loan = replace(self.loan, extra_payment=extra)
                rows = simulate(replace(self.params, mortgage=loan), 300)
                for expected in repayment_schedule(loan):
                    self.assertAlmostEqual(
                        rows[expected["month"]]["loan_balance"],
                        expected["balance"],
                        places=6,
                    )
                self.assertAlmostEqual(rows[-1]["loan_balance"], 0)

    def test_later_rate(self):
        same = replace(self.params, fixed_rate_years=5, later_rate=0.035)
        self.assertAlmostEqual(
            buying_advantage(same), buying_advantage(self.params), places=5
        )
        higher = replace(same, later_rate=0.06)
        self.assertLess(
            buying_advantage(higher), buying_advantage(self.params)
        )
        self.assertAlmostEqual(
            simulate(higher, 300)[-1]["loan_balance"], 0
        )

    def test_break_even_rent(self):
        rent = break_even_rent(self.params)
        self.assertAlmostEqual(
            buying_advantage(replace(self.params, monthly_rent=rent)),
            0,
            places=4,
        )

    def test_break_even_rate(self):
        rate = break_even_rate(self.params)
        self.assertAlmostEqual(
            buying_advantage(replace(
                self.params, mortgage=replace(self.loan, annual_rate=rate)
            )),
            0,
            delta=0.1,
        )

    def test_missing_break_evens(self):
        cheap = replace(self.params, monthly_rent=0)
        self.assertIsNone(break_even_rate(cheap))
        boom = replace(self.params, price_growth=0.2)
        self.assertIsNone(break_even_rent(boom))

    def test_taxes_move_the_result_the_right_way(self):
        base = buying_advantage(self.params)
        self.assertGreater(
            buying_advantage(replace(self.params, interest_tax_relief=0.3)),
            base,
        )
        self.assertGreater(
            buying_advantage(replace(self.params, investment_tax=0.3)),
            base,
        )

    def test_summary_is_consistent(self):
        out = compare_buy_and_rent(self.params)
        results = out["results"]
        self.assertAlmostEqual(
            results["advantage"],
            results["buy_wealth"] - results["rent_wealth"],
        )
        self.assertAlmostEqual(
            results["buy_wealth"],
            results["home_value"] - results["selling_costs"]
            - results["loan_balance"] + results["owner_savings"],
        )
        self.assertEqual(len(out["yearly"]), 31)
        for table in out["sensitivity"].values():
            self.assertAlmostEqual(
                table["rows"][2]["advantages"][2],
                results["advantage"],
                places=6,
            )

    def test_inflation_only_rescales(self):
        real = compare_buy_and_rent(replace(self.params, inflation=0.02))
        nominal = compare_buy_and_rent(self.params)
        self.assertAlmostEqual(
            real["results"]["advantage"] * 1.02**10,
            nominal["results"]["advantage"],
            places=6,
        )
        self.assertEqual(
            real["results"]["break_even_months"],
            nominal["results"]["break_even_months"],
        )


class BuyVsRentApiTests(SimpleTestCase):

    payload = {
        "property_price": 300_000,
        "down_payment": 60_000,
        "annual_rate": 0.035,
        "term_months": 300,
        "monthly_rent": 1400,
        "rent_growth": 0.02,
        "purchase_cost_rate": 0.05,
        "owner_cost_rate": 0.015,
        "price_growth": 0.02,
        "horizon_years": 10,
        "investment_return": 0.04,
    }

    def post(self, **changes):
        return APIClient().post(
            "/api/pricing/mortgage/buy-vs-rent/",
            {**self.payload, **changes},
            format="json",
        )

    def test_valid_request(self):
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertIn("break_even_rate", response.data["results"])

    def test_invalid_requests(self):
        for changes in (
            {"monthly_rent": -1},
            {"monthly_rent": "nan"},
            {"horizon_years": 0},
            {"horizon_years": 41},
            {"annual_rate": 0.31},
            {"down_payment": 300_000},
            {"rental_deposit": 100_000},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.post(**changes).status_code, 400)
