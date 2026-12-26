// Loan inputs shared by the mortgage tabs, as typed text with percent rates.
export const defaultLoan = {
  property_price: "300000",
  down_payment: "60000",
  annual_rate: "3.5",
  term_years: "25",
  extra_payment: "0",
};

// Converts the typed inputs to the values expected by the API.
export function toApiLoan(loan) {
  return {
    property_price: Number(loan.property_price),
    down_payment: Number(loan.down_payment),
    annual_rate: Number(loan.annual_rate) / 100,
    term_months: Number(loan.term_years) * 12,
    extra_payment: Number(loan.extra_payment),
  };
}
