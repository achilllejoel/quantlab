import { useEffect, useRef, useState } from "react";
import { Calculator, ChevronDown, Info, RotateCcw, Scale } from "lucide-react";
import { calculateBuyVsRent } from "../../api/pricing";
import BuyVsRentChart from "./BuyVsRentChart";
import LoanFields from "./LoanFields";
import NumberFields from "./NumberFields";
import {
  advancedFields,
  defaultAssumptions,
  mainFields,
  toApiAssumptions,
} from "./buyVsRent";
import { formatDuration, formatNumber, formatWhole } from "./format";
import { toApiLoan } from "./loan";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const groupTitleClass = "mb-3 text-sm font-semibold text-slate-900";

const sensitivityViews = [
  ["mortgage_rate", "Mortgage rate"],
  ["investment_return", "Investment return"],
];

function formatRate(value) {
  return `${formatNumber(value * 100, 1)}%`;
}

function formatSigned(value) {
  const text = formatWhole(value);
  return Math.round(value) > 0 ? `+${text}` : text;
}

function describeRate(results) {
  if (results.break_even_rate !== null) {
    return `${formatNumber(results.break_even_rate * 100, 2)}%`;
  }
  return results.advantage > 0 ? "Buying wins up to 30%" : "None, even at 0%";
}

function getMeasures({ results, chart_years: years }) {
  return [
    [
      "Buying pulls ahead after",
      results.break_even_months === null
        ? `Not within ${years} years`
        : formatDuration(results.break_even_months),
    ],
    [
      "Break-even rent today",
      results.break_even_rent === null
        ? "Buying wins at any rent"
        : formatWhole(results.break_even_rent),
    ],
    ["Break-even mortgage rate", describeRate(results)],
    ["First month's cost, buying", formatWhole(results.first_owner_cost)],
    ["First month's cost, renting", formatWhole(results.first_renter_cost)],
    ["Cash needed to buy", formatWhole(results.upfront_cash)],
  ];
}

export default function BuyVsRentTab({
  loan,
  onLoanChange,
  onReset,
  assumptions,
  setAssumptions,
  comparison,
  setComparison,
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [sensitivityView, setSensitivityView] = useState("mortgage_rate");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const resultsRef = useRef(null);
  const scrollToResults = useRef(false);

  // Ignore an answer that arrives after leaving the tab.
  useEffect(() => () => {
    requestId.current += 1;
  }, []);

  // On a phone the results sit below the form, so bring them into view.
  useEffect(() => {
    if (comparison && scrollToResults.current && window.innerWidth < 1024) {
      resultsRef.current.scrollIntoView({ behavior: "smooth" });
    }
    scrollToResults.current = false;
  }, [comparison]);

  function clearOutputs() {
    requestId.current += 1;
    setComparison(null);
    setError("");
    setLoading(false);
  }

  function handleLoanChange(event) {
    onLoanChange(event);
    clearOutputs();
  }

  function handleAssumptionChange(event) {
    const { name, value } = event.target;
    setAssumptions((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handleReset() {
    onReset();
    setAssumptions(defaultAssumptions);
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearOutputs();
    const currentRequest = requestId.current;
    setLoading(true);

    try {
      const response = await calculateBuyVsRent({
        ...toApiLoan(loan),
        ...toApiAssumptions(assumptions),
      });
      if (currentRequest === requestId.current) {
        scrollToResults.current = true;
        setComparison(response);
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to compare buying and renting.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  const horizon = Number(assumptions.horizon_years);
  const stay = `${horizon} ${horizon === 1 ? "year" : "years"}`;
  const results = comparison?.results;
  const table = comparison?.sensitivity[sensitivityView];
  const rowLabel = sensitivityViews.find(([key]) => key === sensitivityView)[1];

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <section className={cardClass}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Home &amp; Assumptions
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <h3 className={groupTitleClass}>Mortgage</h3>
            <LoanFields loan={loan} onChange={handleLoanChange} />
          </div>

          <div>
            <h3 className={groupTitleClass}>Renting and owning</h3>
            <NumberFields
              fields={mainFields}
              values={assumptions}
              onChange={handleAssumptionChange}
            />
          </div>

          {/* An invalid field must be visible for the browser to report it. */}
          <div
            className="rounded-md border border-slate-200"
            onInvalidCapture={() => setAdvancedOpen(true)}
          >
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen(!advancedOpen)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
            >
              <span>
                <span className="block text-sm font-medium text-slate-900">
                  Advanced
                </span>
                <span className="block text-sm text-slate-600">
                  Later rate, taxes, selling, inflation
                </span>
              </span>
              <ChevronDown
                size={18}
                className={`shrink-0 text-slate-500 ${
                  advancedOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            <div
              className={
                advancedOpen ? "border-t border-slate-200 p-3" : "hidden"
              }
            >
              <NumberFields
                fields={advancedFields}
                values={assumptions}
                onChange={handleAssumptionChange}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Calculator size={18} />{" "}
            {loading ? "Comparing..." : "Compare"}
          </button>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            Comparison failed: {error}
          </p>
        )}
      </section>

      <div ref={resultsRef} className="min-w-0 scroll-mt-18 space-y-5">
        <section className={cardClass}>
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Results</h2>

          {!comparison ? (
            <div className="flex min-h-72 flex-col items-center justify-center text-center">
              <Scale size={44} className="mb-4 text-slate-300" />
              <h3 className="text-lg font-medium text-slate-700">
                Ready to compare
              </h3>
              <p className="mt-2 max-w-sm text-sm text-slate-500">
                Enter the mortgage and the rent of a similar home, then click
                Compare.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-5">
                <p className="text-sm text-slate-600">
                  After {stay},{" "}
                  {results.advantage >= 0 ? "buying" : "renting"} leaves you
                  better off by
                </p>
                <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                  {formatWhole(Math.abs(results.advantage))}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Wealth of {formatWhole(results.buy_wealth)} when buying
                  against {formatWhole(results.rent_wealth)} when renting
                  {Number(assumptions.inflation) > 0
                    ? ", in today's money"
                    : ""}
                  .
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                {getMeasures(comparison).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm text-slate-600">{label}</dt>
                    <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="flex items-start gap-2 text-sm text-slate-600">
                <Info size={16} className="mt-0.5 shrink-0" />
                <p>
                  Both options spend the same each month, and the cheaper one
                  invests the difference. The renter also invests the cash
                  needed to buy. Buying counts the home as sold at the end of
                  the stay.
                </p>
              </div>
            </div>
          )}
        </section>

        {comparison && (
          <>
            <section className={cardClass}>
              <h3 className="mb-5 text-base font-semibold text-slate-900">
                Wealth by Length of Stay
              </h3>
              <BuyVsRentChart data={comparison.yearly} horizon={horizon} />
            </section>

            <section className={cardClass}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Advantage of Buying After {stay}
                </h3>
                <div
                  role="group"
                  aria-label="Assumption to vary"
                  className="flex gap-2"
                >
                  {sensitivityViews.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSensitivityView(key)}
                      aria-pressed={sensitivityView === key}
                      className={`min-h-10 rounded-md border px-3 text-sm font-medium lg:min-h-8 ${
                        sensitivityView === key
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm tabular-nums">
                  <thead className="text-slate-600">
                    <tr>
                      <th
                        rowSpan={2}
                        className="px-3 py-2 text-left align-bottom font-medium"
                      >
                        {rowLabel}
                      </th>
                      <th colSpan={5} className="px-3 py-1 text-center font-medium">
                        Home price growth per year
                      </th>
                    </tr>
                    <tr>
                      {table.columns.map((growth) => (
                        <th key={growth} className="px-3 py-2 font-medium">
                          {formatRate(growth)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row) => (
                      <tr key={row.value} className="border-t border-slate-200">
                        <th className="px-3 py-2 text-left font-medium text-slate-600">
                          {formatRate(row.value)}
                        </th>
                        {row.advantages.map((advantage, index) => (
                          <td
                            key={table.columns[index]}
                            className={`px-3 py-2 whitespace-nowrap ${
                              advantage >= 0
                                ? "bg-blue-50 text-blue-700"
                                : "bg-orange-50 text-orange-800"
                            }`}
                          >
                            {formatSigned(advantage)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                A plus sign means buying wins, a minus sign that renting does.
              </p>
            </section>

            <section className={cardClass}>
              <h3 className="mb-4 text-base font-semibold text-slate-900">
                Comparison by Year
              </h3>
              <div className="max-h-96 overflow-auto">
                <table className="w-full text-right text-sm tabular-nums">
                  <thead className="sticky top-0 bg-white text-xs text-slate-500">
                    <tr className="border-b border-slate-200">
                      {[
                        "Year",
                        "Home value",
                        "Loan left",
                        "Wealth buying",
                        "Wealth renting",
                      ].map((title) => (
                        <th
                          key={title}
                          className="px-3 py-2 font-medium whitespace-nowrap"
                        >
                          {title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-slate-700">
                    {comparison.yearly.map((row) => (
                      <tr key={row.year} className="border-b border-slate-100">
                        <td className="px-3 py-2">{row.year}</td>
                        <td className="px-3 py-2">
                          {formatWhole(row.home_value)}
                        </td>
                        <td className="px-3 py-2">
                          {formatWhole(row.loan_balance)}
                        </td>
                        <td className="px-3 py-2">
                          {formatWhole(row.buy_wealth)}
                        </td>
                        <td className="px-3 py-2">
                          {formatWhole(row.rent_wealth)}
                        </td>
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
  );
}
