import { useEffect, useRef, useState } from "react";
import { Calculator, Info, KeyRound, RotateCcw } from "lucide-react";
import { calculateMortgage } from "../api/pricing";
import MortgageCharts from "../components/pricing/MortgageCharts";
import { formatAmount, formatNumber } from "../components/pricing/format";

const initialParams = {
  property_price: "300000",
  down_payment: "60000",
  annual_rate: "3.5",
  term_years: "25",
  extra_payment: "0",
};

const fields = [
  ["property_price", "Property price", "1", "1000000000000", "any"],
  ["down_payment", "Down payment", "0", "1000000000000", "any"],
  ["annual_rate", "Annual interest rate (%)", "0", "30", "any"],
  ["term_years", "Term (whole years)", "1", "50", "1"],
  ["extra_payment", "Extra monthly payment", "0", "1000000000000", "any"],
];

const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const views = [
  ["yearly", "Yearly"],
  ["monthly", "Monthly"],
];

function formatDuration(months) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest || !years) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);
  return parts.join(" ");
}

const measures = [
  ["loan_amount", "Loan amount", formatAmount],
  [
    "loan_to_value",
    "Loan-to-value",
    (value) => `${formatNumber(value * 100, 1)}%`,
  ],
  ["total_interest", "Total interest", formatAmount],
  ["total_paid", "Total repaid", formatAmount],
  ["months_to_repay", "Repaid in", formatDuration],
];

const extraMeasures = [
  ["total_monthly_payment", "Monthly payment with extra", formatAmount],
  ["months_saved", "Time saved", formatDuration],
  ["interest_saved", "Interest saved", formatAmount],
];

export default function Mortgage() {
  const [params, setParams] = useState(initialParams);
  const [view, setView] = useState("yearly");
  const [mortgage, setMortgage] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const resultsRef = useRef(null);

  // On a phone the results sit below the form, so bring them into view.
  useEffect(() => {
    if (mortgage && window.innerWidth < 1024) {
      resultsRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [mortgage]);

  function clearOutputs() {
    requestId.current += 1;
    setMortgage(null);
    setError("");
    setLoading(false);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setParams((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handleReset() {
    setParams(initialParams);
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearOutputs();
    const currentRequest = requestId.current;
    setLoading(true);

    try {
      const response = await calculateMortgage({
        property_price: Number(params.property_price),
        down_payment: Number(params.down_payment),
        annual_rate: Number(params.annual_rate) / 100,
        term_months: Number(params.term_years) * 12,
        extra_payment: Number(params.extra_payment),
      });
      if (currentRequest === requestId.current) setMortgage(response);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to calculate the mortgage.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  const hasExtra = Number(params.extra_payment) > 0;
  const shownMeasures = hasExtra ? [...measures, ...extraMeasures] : measures;

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Mortgage Calculator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Monthly payment, interest cost and repayment schedule.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Loan</h2>
            <button
              type="button"
              onClick={handleReset}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4">
              {fields.map(([name, label, min, max, step]) => (
                <label key={name} className="block min-w-0">
                  <span className="mb-1.5 block text-sm text-slate-700">
                    {label}
                  </span>
                  <input
                    name={name}
                    type="number"
                    step={step}
                    min={min}
                    max={max}
                    required
                    value={params[name]}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Calculator size={18} />{" "}
              {loading ? "Calculating..." : "Calculate Mortgage"}
            </button>
          </form>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              Calculation failed: {error}
            </p>
          )}
        </section>

        <div ref={resultsRef} className="min-w-0 scroll-mt-18 space-y-5">
          <section className={cardClass}>
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-slate-900">Results</h2>
            </div>

            {!mortgage ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <KeyRound size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to calculate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the loan details, then click Calculate Mortgage.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">Monthly payment</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {formatAmount(mortgage.results.monthly_payment)}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                  {shownMeasures.map(([key, label, format]) => (
                    <div
                      key={key}
                      className="min-w-0"
                    >
                      <dt className="text-sm text-slate-600">{label}</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                        {format(mortgage.results[key])}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <Info size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Assumes a nominal rate that stays fixed for the whole term.
                    Fees, insurance and taxes are not included, and amounts are
                    not rounded to the cent each month.
                  </p>
                </div>
              </div>
            )}
          </section>

          {mortgage && (
            <>
              <MortgageCharts
                yearly={mortgage.yearly}
                balances={mortgage.balances}
                hasExtra={hasExtra}
              />

              <section className={cardClass}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-slate-900">
                    Repayment Schedule
                  </h3>
                  <div
                    role="group"
                    aria-label="Schedule detail"
                    className="flex gap-2"
                  >
                    {views.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setView(key)}
                        aria-pressed={view === key}
                        className={`min-h-10 rounded-md border px-3 text-sm font-medium lg:min-h-8 ${
                          view === key
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-right text-sm tabular-nums">
                    <thead className="sticky top-0 bg-white text-xs text-slate-500">
                      <tr className="border-b border-slate-200">
                        <th className="px-3 py-2 font-medium whitespace-nowrap">
                          {view === "yearly" ? "Year" : "Month"}
                        </th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Payment</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Interest</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Principal</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      {mortgage[view].map((row) => (
                        <tr
                          key={row.month ?? row.year}
                          className="border-b border-slate-100"
                        >
                          <td className="px-3 py-2 whitespace-nowrap">{row.month ?? row.year}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.payment)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.interest)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatAmount(row.principal)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
