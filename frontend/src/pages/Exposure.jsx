import { useEffect, useRef, useState } from "react";
import { Activity, Calculator, Info, RotateCcw } from "lucide-react";
import { calculateSwapExposure } from "../api/pricing";
import CurveEditor from "../components/pricing/CurveEditor";
import ExposureChart from "../components/pricing/ExposureChart";
import MethodNote from "../components/pricing/MethodNote";
import SimulationFields from "../components/pricing/SimulationFields";
import SwapFields from "../components/pricing/SwapFields";
import { defaultCurve, toApiCurve } from "../components/pricing/curve";
import { formatAmount, formatNumber } from "../components/pricing/format";
import {
  defaultSimulation,
  pathsField,
  rateModelFields,
  toApiSimulation,
} from "../components/pricing/simulation";
import { defaultSwap, toApiSwap } from "../components/pricing/swap";

const defaultModel = { ...defaultSimulation, confidence: "0.95" };

const modelFields = [
  ...rateModelFields,
  [
    "confidence",
    "PFE confidence",
    [
      ["0.95", "95%"],
      ["0.975", "97.5%"],
      ["0.99", "99%"],
    ],
  ],
  pathsField,
];

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

function formatYear(value) {
  return `Year ${formatNumber(value, 2)}`;
}

const measures = [
  ["peak_pfe_time", "Peak PFE reached", formatYear],
  ["peak_expected_exposure", "Peak expected exposure", formatAmount],
  ["peak_expected_exposure_time", "Peak expected exposure reached", formatYear],
  ["expected_positive_exposure", "Average expected exposure (EPE)", formatAmount],
  ["expected_negative_exposure", "Average negative exposure (ENE)", formatAmount],
  ["npv", "Swap value today", formatAmount],
];

export default function Exposure() {
  const [swap, setSwap] = useState(defaultSwap);
  const [model, setModel] = useState(defaultModel);
  const [curve, setCurve] = useState(defaultCurve);
  const [exposure, setExposure] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const resultsRef = useRef(null);

  // On a phone the results sit below the form, so bring them into view.
  useEffect(() => {
    if (exposure && window.innerWidth < 1024) {
      resultsRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [exposure]);

  function clearOutputs() {
    requestId.current += 1;
    setExposure(null);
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
      const response = await calculateSwapExposure({
        ...toApiSwap(swap),
        ...toApiSimulation(model),
        confidence: Number(model.confidence),
        curve: toApiCurve(curve),
      });
      if (currentRequest === requestId.current) setExposure(response);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to simulate the exposure.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  const pfeLabel = `PFE ${Number((Number(model.confidence) * 100).toFixed(1))}%`;

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Swap Exposure &amp; PFE
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          What a swap counterparty could owe you over the life of the trade.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Swap &amp; Model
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
              fields={modelFields}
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
              {loading ? "Simulating..." : "Simulate Exposure"}
            </button>
          </form>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              Simulation failed: {error}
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

            {!exposure ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <Activity size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to simulate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the swap, the model and the zero curve, then click
                  Simulate Exposure.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">Peak {pfeLabel}</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {formatAmount(exposure.results.peak_pfe)}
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
                        {format(exposure.results[key])}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <Info size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Rates follow a one-factor Hull-White model fitted to the
                    curve. Exposures are risk-neutral, not discounted, and assume
                    a single trade without collateral or netting.
                  </p>
                </div>
              </div>
            )}
          </section>

          {exposure && (
            <>
              <section className={cardClass}>
                <ExposureChart data={exposure.profile} pfeLabel={pfeLabel} />
              </section>

              <section className={cardClass}>
                <h3 className="mb-4 text-lg font-semibold text-slate-900">
                  Exposure by Date
                </h3>
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-right text-sm tabular-nums">
                    <thead className="sticky top-0 bg-white text-xs text-slate-500">
                      <tr className="border-b border-slate-200">
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Time (years)</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">{pfeLabel}</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Expected exposure</th>
                        <th className="px-3 py-2 font-medium whitespace-nowrap">Negative exposure</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      {exposure.profile.map((row) => (
                        <tr key={row.time} className="border-b border-slate-100">
                          <td className="px-3 py-2 whitespace-nowrap">{formatNumber(row.time, 3)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{formatAmount(row.pfe)}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatAmount(row.expected_exposure)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {formatAmount(row.negative_exposure)}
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

      <MethodNote tool="exposure" />
    </div>
  );
}
