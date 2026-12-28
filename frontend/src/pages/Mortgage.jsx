import { useState } from "react";
import BuyVsRentTab from "../components/pricing/BuyVsRentTab";
import MethodNote from "../components/pricing/MethodNote";
import RepaymentTab from "../components/pricing/RepaymentTab";
import { defaultAssumptions } from "../components/pricing/buyVsRent";
import { defaultLoan } from "../components/pricing/loan";

const tabs = [
  ["repayment", "Repayment"],
  ["buy_vs_rent", "Buy vs rent"],
];

export default function Mortgage() {
  const [tab, setTab] = useState("repayment");
  const [loan, setLoan] = useState(defaultLoan);
  const [assumptions, setAssumptions] = useState(defaultAssumptions);
  const [mortgage, setMortgage] = useState(null);
  const [comparison, setComparison] = useState(null);

  // Both tabs use the loan, so changing it outdates both results.
  function updateLoan(values) {
    setLoan(values);
    setMortgage(null);
    setComparison(null);
  }

  function handleLoanChange(event) {
    const { name, value } = event.target;
    updateLoan({ ...loan, [name]: value });
  }

  const loanProps = {
    loan,
    onLoanChange: handleLoanChange,
    onReset: () => updateLoan(defaultLoan),
  };

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Mortgage Calculator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Monthly payment and repayment schedule, and whether buying beats
          renting.
        </p>
      </header>

      <div
        role="group"
        aria-label="Mortgage analysis"
        className="flex gap-6 border-b border-slate-200"
      >
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`-mb-px min-h-11 border-b-2 px-1 text-base font-medium ${
              tab === key
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "repayment" ? (
        <RepaymentTab
          {...loanProps}
          mortgage={mortgage}
          setMortgage={setMortgage}
        />
      ) : (
        <BuyVsRentTab
          {...loanProps}
          assumptions={assumptions}
          setAssumptions={setAssumptions}
          comparison={comparison}
          setComparison={setComparison}
        />
      )}

      <MethodNote tool={tab === "repayment" ? "repayment" : "buyVsRent"} />
    </div>
  );
}
