// What each tool does, what it leaves out and how it was checked.
export const methodNotes = {
  repayment: {
    method: [
      "Equal monthly payments. Each month charges one twelfth of the yearly rate on the remaining balance, and the rest repays the loan.",
      "Extra payments shorten the loan; the regular payment stays the same.",
    ],
    limits: [
      "The rate stays fixed for the whole term.",
      "Fees, insurance, taxes and early repayment penalties are left out.",
      "Amounts are not rounded to the cent, so a bank's schedule can differ slightly.",
    ],
    checks: [
      "The payment matches a standard textbook value.",
      "The payments, discounted at the loan rate, add up to the amount borrowed.",
    ],
  },
  buyVsRent: {
    method: [
      "Both options spend the same each month, and the cheaper one invests the difference. The renter also invests the cash needed to buy.",
      "Buying counts the home as sold at the end of the stay, after selling costs and the remaining loan.",
    ],
    limits: [
      "Home prices, rents and investments grow at constant rates. Real ones do not.",
      "Taxes are simple percentages, not the rules of a given country.",
      "Buying \"pulls ahead\" the first time its wealth is higher. Renting could lead again later.",
    ],
    checks: [
      "A simple case matches a calculation done by hand.",
      "The result matches a separate calculation from the monthly costs.",
      "The loan balance matches the Repayment tab month by month.",
    ],
  },
  bonds: {
    method: [
      "Each coupon and the face value are discounted on the zero-coupon curve, with continuous compounding.",
      "Yield, duration, convexity and DV01 are then derived from that price.",
    ],
    limits: [
      "No credit spread: the issuer's default risk is not priced unless you add it to the curve.",
      "Rates are interpolated in straight lines, which can make forward rates jump.",
      "Time is in fractions of a year, without holidays or day-count conventions.",
    ],
    checks: [
      "A bond paying its own yield is worth its face value.",
      "Zero-coupon prices match the closed formula.",
      "Duration and convexity match a repricing after a small change in yield.",
    ],
  },
  swaps: {
    method: [
      "Floating payments are projected at the curve's forward rates, and both legs are discounted on the same curve.",
      "DV01 is the change in value when the whole curve moves by 1 bp.",
    ],
    limits: [
      "One curve does both jobs. Market practice uses separate projection and discounting curves.",
      "The ECB curve button loads government bond rates, not swap rates, so results with it are only indicative.",
      "The swap starts today, with no spread on the floating leg.",
      "Holidays, day-count conventions, collateral and funding costs are left out.",
    ],
    checks: [
      "On a flat curve, the par rate matches the closed formula.",
      "A swap struck at the par rate is worth zero.",
      "Receiving fixed is worth a bond minus its face value.",
    ],
  },
  options: {
    method: [
      "Black-Scholes-Merton closed formula for European options, with a continuous dividend yield.",
      "The chart recalculates the price and Greeks as the spot price moves.",
    ],
    limits: [
      "One constant volatility: no smile, skew or term structure.",
      "Interest rate and dividend yield are constant. Dividends paid on set dates are not modelled.",
      "No early exercise, so American options are not covered.",
    ],
    checks: [
      "The call price matches a standard reference value.",
      "Calls and puts respect put-call parity.",
    ],
  },
  exposure: {
    method: [
      "Interest rates are simulated with a one-factor Hull-White model fitted to the curve. The swap is revalued on every path and date.",
      "Expected exposure is the average of what the counterparty would owe. PFE is the chosen percentile.",
    ],
    limits: [
      "Volatility and mean reversion are typed in, not calibrated to market prices. This matters most.",
      "The ECB curve button loads government bond rates, not swap rates, so results with it are only indicative.",
      "PFE is risk-neutral. Risk limits often rely on historical scenarios instead.",
      "With one factor, the whole curve moves together.",
      "One trade only, without netting or collateral.",
      "The same inputs always give the same result, but it still carries simulation error: about 1% to 2% in the default example.",
    ],
    checks: [
      "In a test case, exposure and PFE on payment dates are within 3% of a separate numerical calculation.",
      "Without volatility, exposure equals the swap's forward value.",
      "Paying and receiving fixed give mirrored results.",
    ],
  },
  cva: {
    method: [
      "CVA adds up, over the life of the swap, the discounted exposure times the probability of default times the loss given default.",
      "Default probabilities come from the CDS spread and the recovery rate. DVA does the same for your own default.",
    ],
    limits: [
      "It inherits the limits of the exposure simulation, including the uncalibrated volatility.",
      "The ECB curve button loads government bond rates, not swap rates, so results with it are only indicative.",
      "One flat CDS spread per side, instead of a curve by maturity.",
      "Defaults are independent of interest rates, so there is no wrong-way risk.",
      "CVA and DVA are separate: which side defaults first is ignored.",
      "Netting, collateral and funding costs are left out.",
    ],
    checks: [
      "In a test case, discounted exposure is within 3% of separately calculated swaption values.",
      "With constant exposure, the loss matches the closed formula.",
      "Your CVA equals the DVA seen from the other side.",
    ],
  },
};
