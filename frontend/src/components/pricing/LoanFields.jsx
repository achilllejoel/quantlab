import NumberFields from "./NumberFields";

const fields = [
  ["property_price", "Property price", "1", "1000000000000", "any"],
  ["down_payment", "Down payment", "0", "1000000000000", "any"],
  ["annual_rate", "Mortgage rate (%)", "0", "30", "any"],
  ["term_years", "Term (whole years)", "1", "50", "1"],
  ["extra_payment", "Extra monthly payment", "0", "1000000000000", "any"],
];

export default function LoanFields({ loan, onChange }) {
  return <NumberFields fields={fields} values={loan} onChange={onChange} />;
}
