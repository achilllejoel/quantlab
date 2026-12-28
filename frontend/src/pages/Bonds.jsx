import { useEffect, useRef, useState } from "react";
import { Calculator, Info, Landmark, RotateCcw } from "lucide-react";
import { calculateBond } from "../api/pricing";
import BondPriceChart from "../components/pricing/BondPriceChart";
import CurveEditor from "../components/pricing/CurveEditor";
import MethodNote from "../components/pricing/MethodNote";
import { defaultCurve, toApiCurve } from "../components/pricing/curve";
import { formatNumber, formatPercent } from "../components/pricing/format";

const initialParams = {
  face_value: "100",
  coupon_rate: "4",
  maturity: "10",
  frequency: "2",
};

const fields = [
  ["face_value", "Face value", "0.01", "1000000000000"],
  ["coupon_rate", "Annual coupon (%)", "0", "100"],
  ["maturity", "Maturity (years)", "0.01", "100"],
];

const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const measures = [
  ["yield_to_maturity", "Yield to maturity", formatPercent],
  ["dirty_price", "Dirty price", formatNumber],
  ["accrued_interest", "Accrued interest", formatNumber],
  ["macaulay_duration", "Macaulay duration", formatNumber],
  ["modified_duration", "Modified duration", formatNumber],
  ["convexity", "Convexity", formatNumber],
  ["dv01", "DV01", formatNumber],
];

export default function Bonds() {
  const [params, setParams] = useState(initialParams);
  const [curve, setCurve] = useState(defaultCurve);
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

  function handleCurveChange(points) {
    setCurve(points);
    clearOutputs();
  }

  function handleReset() {
    setParams(initialParams);
    setCurve(defaultCurve);
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearOutputs();
    const currentRequest = requestId.current;
    setLoading(true);

    try {
      const response = await calculateBond({
        face_value: Number(params.face_value),
        coupon_rate: Number(params.coupon_rate) / 100,
        maturity: Number(params.maturity),
        frequency: Number(params.frequency),
        curve: toApiCurve(curve),
      });
      if (currentRequest === requestId.current) setValuation(response);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to price the bond.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Bond Pricing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Fixed-rate bond valuation and interest rate risk.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Bond &amp; Curve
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
            <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4">
              {fields.map(([name, label, min, max]) => (
                <label key={name} className="block min-w-0">
                  <span className="mb-1.5 block text-sm text-slate-700">
                    {label}
                  </span>
                  <input
                    name={name}
                    type="number"
                    step="any"
                    min={min}
                    max={max}
                    required
                    value={params[name]}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </label>
              ))}

              <label className="block min-w-0">
                <span className="mb-1.5 block text-sm text-slate-700">
                  Coupon frequency
                </span>
                <select
                  name="frequency"
                  value={params.frequency}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="1">Annual</option>
                  <option value="2">Semiannual</option>
                  <option value="4">Quarterly</option>
                </select>
              </label>
            </div>

            <CurveEditor points={curve} onChange={handleCurveChange} />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Calculator size={18} />{" "}
              {loading ? "Calculating..." : "Calculate Price"}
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
                <Landmark size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to calculate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the bond and the zero curve, then click Calculate Price.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">Clean price</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {formatNumber(valuation.results.clean_price)}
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
                    The yield is compounded at the coupon frequency. Durations
                    are in years. DV01 is the price change for a 1 bp move in
                    yield.
                  </p>
                </div>
              </div>
            )}
          </section>

          {valuation && (
            <>
              <section className={cardClass}>
                <BondPriceChart data={valuation.curve_shifts} />
              </section>

              <section className={cardClass}>
                <h3 className="mb-4 text-lg font-semibold text-slate-900">
                  Cash Flows
                </h3>
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-right text-sm tabular-nums">
                    <thead className="sticky top-0 bg-white text-xs text-slate-500">
                      <tr className="border-b border-slate-200">
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Time (years)</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Cash flow</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Zero rate</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Discount factor</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Present value</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      {valuation.cash_flows.map((row) => (
                        <tr key={row.time} className="border-b border-slate-100">
                          <td className="px-3 py-2 whitespace-nowrap">{formatNumber(row.time, 2)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatNumber(row.cash_flow)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatPercent(row.zero_rate)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatNumber(row.discount_factor, 6)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatNumber(row.present_value)}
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

      <MethodNote tool="bonds" />
    </div>
  );
}
