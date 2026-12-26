// Buy vs rent inputs as typed text, with rates in percent.
export const defaultAssumptions = {
  monthly_rent: "1400",
  rent_growth: "2",
  purchase_cost_rate: "5",
  owner_cost_rate: "1.5",
  price_growth: "2",
  investment_return: "4",
  horizon_years: "10",
  fixed_rate_years: "0",
  later_rate: "3.5",
  selling_cost_rate: "2",
  interest_tax_relief: "0",
  investment_tax: "0",
  renter_monthly_costs: "0",
  rental_deposit: "0",
  inflation: "0",
};

// Each field is [name, label, min, max, step].
export const mainFields = [
  ["monthly_rent", "Monthly rent", "0", "1000000000", "any"],
  ["rent_growth", "Rent increase (%/year)", "-10", "20", "any"],
  ["purchase_cost_rate", "Purchase costs (% of price)", "0", "50", "any"],
  ["owner_cost_rate", "Owner's costs (% of value/year)", "0", "20", "any"],
  ["price_growth", "Home price growth (%/year)", "-10", "20", "any"],
  ["investment_return", "Investment return (%/year)", "-10", "20", "any"],
  ["horizon_years", "Years you plan to stay", "1", "40", "1"],
];

export const advancedFields = [
  ["fixed_rate_years", "Rate fixed for (years, 0 = always)", "0", "50", "1"],
  ["later_rate", "Mortgage rate after that (%)", "0", "30", "any"],
  ["selling_cost_rate", "Selling costs (% of price)", "0", "50", "any"],
  ["interest_tax_relief", "Tax relief on interest (%)", "0", "100", "any"],
  ["investment_tax", "Tax on investment return (%)", "0", "100", "any"],
  ["inflation", "Inflation (%/year)", "0", "20", "any"],
  ["renter_monthly_costs", "Tenant's other monthly costs", "0", "1000000000", "any"],
  ["rental_deposit", "Rental deposit", "0", "1000000000", "any"],
];

const amounts = [
  "monthly_rent",
  "horizon_years",
  "fixed_rate_years",
  "renter_monthly_costs",
  "rental_deposit",
];

// Converts the typed inputs to the values expected by the API.
export function toApiAssumptions(assumptions) {
  return Object.fromEntries(
    Object.entries(assumptions).map(([name, value]) => [
      name,
      amounts.includes(name) ? Number(value) : Number(value) / 100,
    ])
  );
}
