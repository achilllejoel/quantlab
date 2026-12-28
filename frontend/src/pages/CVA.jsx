import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Calculator, Info, RotateCcw } from "lucide-react";
import { calculateSwapCva } from "../api/pricing";
import CurveEditor from "../components/pricing/CurveEditor";
import CvaCharts from "../components/pricing/CvaCharts";
import MethodNote from "../components/pricing/MethodNote";
import SimulationFields from "../components/pricing/SimulationFields";
import SwapFields from "../components/pricing/SwapFields";
import { defaultCurve, toApiCurve } from "../components/pricing/curve";
import {
  formatAmount,
  formatNumber,
  formatPercent,
} from "../components/pricing/format";
import {
  defaultSimulation,
  pathsField,
  rateModelFields,
  toApiSimulation,
} from "../components/pricing/simulation";
import { defaultSwap, toApiSwap } from "../components/pricing/swap";

const defaultModel = {
  ...defaultSimulation,
  counterparty_spread: "150",
  counterparty_recovery: "40",
  own_spread: "50",
  own_recovery: "40",
};

const creditFields = [
  ["counterparty_spread", "Counterparty CDS spread (bp)", "5000"],
  ["counterparty_recovery", "Counterparty recovery (%)", "95"],
  ["own_spread", "Your CDS spread (bp)", "5000"],
  ["own_recovery", "Your recovery (%)", "95"],
];

const simulationFields = [...rateModelFields, pathsField];

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const measures = [
  ["npv", "Swap value without credit risk", formatAmount],
  ["dva", "DVA (your own default)", formatAmount],
  ["adjusted_value", "Value after CVA and DVA", formatAmount],
  [
    "cva_running_spread",
    "CVA as a yearly rate",
    (value) => `${formatNumber(value * 10000, 2)} bp`,
  ],
  ["cs01", "CVA change for +1 bp spread", formatAmount],
  ["default_probability", "Default probability to maturity", formatPercent],
];

export default function CVA() {
  const [swap, setSwap] = useState(defaultSwap);
  const [model, setModel] = useState(defaultModel);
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

  function handleSwapChange(event) {
    const { name, value } = event.target;
    setSwap((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handlePosition(position) {
    setSwap((previous) => ({ ...previous, position }));
    clearOutputs();
  }

  function handleModelChange(event) {
    const { name, value } = event.target;
    setModel((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handleCurveChange(points) {
    setCurve(points);
    clearOutputs();
  }

  function handleReset() {
    setSwap(defaultSwap);
    setModel(defaultModel);
    setCurve(defaultCurve);
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearOutputs();
    const currentRequest = requestId.current;
    setLoading(true);

    try {
      const response = await calculateSwapCva({
        ...toApiSwap(swap),
        ...toApiSimulation(model),
        counterparty_spread: Number(model.counterparty_spread) / 10000,
        counterparty_recovery: Number(model.counterparty_recovery) / 100,
        own_spread: Number(model.own_spread) / 10000,
        own_recovery: Number(model.own_recovery) / 100,
        curve: toApiCurve(curve),
      });
      if (currentRequest === requestId.current) setValuation(response);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to calculate the CVA.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Swap CVA
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          The cost of a swap counterparty defaulting before maturity.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Swap &amp; Credit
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
              params={swap}
              onChange={handleSwapChange}
              onPositionChange={handlePosition}
              maxMaturity="30"
            />

            <SimulationFields
              fields={creditFields}
              params={model}
              onChange={handleModelChange}
            />

            <SimulationFields
              fields={simulationFields}
              params={model}
              onChange={handleModelChange}
            />

            <CurveEditor points={curve} onChange={handleCurveChange} />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Calculator size={18} />{" "}
              {loading ? "Calculating..." : "Calculate CVA"}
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
                <ShieldCheck size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to calculate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the swap, both credit spreads and the zero curve, then
                  click Calculate CVA.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">Credit valuation adjustment</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {formatAmount(valuation.results.cva)}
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
                    Default probabilities come from flat CDS spreads. Exposures
                    use the same Hull-White simulation as the Exposure page,
                    discounted. Defaults are assumed independent of interest
                    rates, with no collateral or netting.
                  </p>
                </div>
              </div>
            )}
          </section>

          {valuation && (
            <>
              <CvaCharts
                yearly={valuation.yearly}
                spreadCurve={valuation.spread_curve}
                spreadBp={Number(model.counterparty_spread)}
              />

              <section className={cardClass}>
                <h3 className="mb-4 text-lg font-semibold text-slate-900">
                  CVA by Year
                </h3>
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-right text-sm tabular-nums">
                    <thead className="sticky top-0 bg-white text-xs text-slate-500">
                      <tr className="border-b border-slate-200">
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Year</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">
                          Average discounted exposure
                        </th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">
                          Default probability
                        </th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">CVA</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      {valuation.yearly.map((row) => (
                        <tr key={row.year} className="border-b border-slate-100">
                          <td className="px-3 py-2 whitespace-nowrap">{row.year}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatAmount(row.average_exposure)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatPercent(row.default_probability)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.cva)}</td>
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

      <MethodNote tool="cva" />
    </div>
  );
}
