import { useEffect, useRef, useState } from "react";
import { Calculator, Info, ArrowLeftRight, RotateCcw } from "lucide-react";
import { calculateSwap } from "../api/pricing";
import MethodNote from "../components/pricing/MethodNote";
import SwapFields from "../components/pricing/SwapFields";
import SwapValueChart from "../components/pricing/SwapValueChart";
import CurveEditor from "../components/pricing/CurveEditor";
import { defaultCurve, toApiCurve } from "../components/pricing/curve";
import {
  formatAmount,
  formatNumber,
  formatPercent,
} from "../components/pricing/format";
import { defaultSwap, toApiSwap } from "../components/pricing/swap";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const legs = [
  ["fixed_leg", "Fixed leg"],
  ["floating_leg", "Floating leg"],
];

const measures = [
  ["par_rate", "Par rate", (value) => `${formatNumber(value * 100, 4)}%`],
  ["fixed_leg_pv", "Fixed leg value", formatAmount],
  ["floating_leg_pv", "Floating leg value", formatAmount],
  ["annuity", "Annuity", (value) => formatNumber(value, 4)],
  ["dv01", "DV01", formatAmount],
];

export default function Swaps() {
  const [params, setParams] = useState(defaultSwap);
  const [curve, setCurve] = useState(defaultCurve);
  const [leg, setLeg] = useState("fixed_leg");
  const [valuation, setValuation] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const resultsRef = useRef(null);

  // On a phone the results sit below the form, so bring them into view.
  useEffect(() => {
    if (valuation && window.innerWidth < 1024) {
      resultsRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [valuation]);

  function clearOutputs() {
    requestId.current += 1;
    setValuation(null);
    setError("");
    setLoading(false);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setParams((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handlePosition(position) {
    setParams((previous) => ({ ...previous, position }));
    clearOutputs();
  }

  function handleCurveChange(points) {
    setCurve(points);
    clearOutputs();
  }

  function handleReset() {
    setParams(defaultSwap);
    setCurve(defaultCurve);
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearOutputs();
    const currentRequest = requestId.current;
    setLoading(true);

    try {
      const response = await calculateSwap({
        ...toApiSwap(params),
        curve: toApiCurve(curve),
      });
      if (currentRequest === requestId.current) setValuation(response);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to price the swap.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Swap Pricing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Fixed-for-floating interest rate swap valuation and risk.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Swap &amp; Curve
            </h2>
            <button
              type="button"
              onClick={handleReset}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <SwapFields
              params={params}
              onChange={handleChange}
              onPositionChange={handlePosition}
            />

            <CurveEditor points={curve} onChange={handleCurveChange} />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Calculator size={18} />{" "}
              {loading ? "Calculating..." : "Calculate Value"}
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
              <h2 className="text-lg font-semibold text-slate-900">
                Results &amp; Analytics
              </h2>
            </div>

            {!valuation ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <ArrowLeftRight size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to calculate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the swap and the zero curve, then click Calculate Value.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">Net present value</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {formatAmount(valuation.results.npv)}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                  {measures.map(([key, label, format]) => (
                    <div
                      key={key}
                      className="min-w-0"
                    >
                      <dt className="text-sm text-slate-600">{label}</dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                        {format(valuation.results[key])}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <Info size={16} className="mt-0.5 shrink-0" />
                  <p>
                    The swap starts today, and one curve is used for both
                    forward rates and discounting. DV01 is the change in value
                    when the whole zero curve rises by 1 bp.
                  </p>
                </div>
              </div>
            )}
          </section>

          {valuation && (
            <>
              <section className={cardClass}>
                <SwapValueChart data={valuation.curve_shifts} />
              </section>

              <section className={cardClass}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-slate-900">
                    Cash Flows
                  </h3>
                  <div role="group" aria-label="Swap leg" className="flex gap-2">
                    {legs.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setLeg(key)}
                        aria-pressed={leg === key}
                        className={`min-h-10 rounded-md border px-3 text-sm font-medium lg:min-h-8 ${
                          leg === key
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
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Time (years)</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">
                          {leg === "fixed_leg" ? "Fixed rate" : "Forward rate"}
                        </th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Cash flow</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Discount factor</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Present value</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      {valuation[leg].map((row) => (
                        <tr key={row.time} className="border-b border-slate-100">
                          <td className="px-3 py-2 whitespace-nowrap">{formatNumber(row.time, 2)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatPercent(row.rate)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.cash_flow)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatNumber(row.discount_factor, 6)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatAmount(row.present_value)}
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

      <MethodNote tool="swaps" />
    </div>
  );
}
