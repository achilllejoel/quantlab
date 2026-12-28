import { useEffect, useRef, useState } from "react";
import { Calculator, Info, RotateCcw, TrendingUp } from "lucide-react";
import { calculateBlackScholes, calculateSensitivities } from "../api/pricing";
import MethodNote from "../components/pricing/MethodNote";
import SensitivityCharts from "../components/pricing/SensitivityCharts";

const initialParams = {
  spot: 100,
  strike: 100,
  maturity: 1,
  volatility: 0.2,
  rate: 0.05,
  dividend: 0,
  option_type: "call",
};

const fields = [
  ["spot", "Spot price (S)"],
  ["strike", "Strike price (K)"],
  ["maturity", "Maturity (years, T)"],
  ["volatility", "Volatility (σ)"],
  ["rate", "Risk-free rate (r)"],
  ["dividend", "Dividend yield (q)"],
];

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const greekNames = ["delta", "gamma", "vega", "theta", "rho"];

export default function Options() {
  const [params, setParams] = useState(initialParams);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sensitivityData, setSensitivityData] = useState(null);
  const [sensitivityError, setSensitivityError] = useState("");
  const requestId = useRef(0);
  const resultsRef = useRef(null);

  // On a phone the results sit below the form, so bring them into view.
  useEffect(() => {
    if (results && window.innerWidth < 1024) {
      resultsRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [results]);

  function clearOutputs() {
    requestId.current += 1;
    setResults(null);
    setError("");
    setSensitivityData(null);
    setSensitivityError("");
    setLoading(false);
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setParams((previous) => ({ ...previous, [name]: value }));
    clearOutputs();
  }

  function handleOptionType(type) {
    setParams((previous) => ({ ...previous, option_type: type }));
    clearOutputs();
  }

  function handleReset() {
    setParams({ ...initialParams });
    clearOutputs();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    setSensitivityError("");
    setResults(null);
    setSensitivityData(null);

    const normalizedParams = {
      ...params,
      spot: Number(params.spot),
      strike: Number(params.strike),
      maturity: Number(params.maturity),
      volatility: Number(params.volatility),
      rate: Number(params.rate),
      dividend: Number(params.dividend),
    };

    try {
      const pricingResponse = await calculateBlackScholes(normalizedParams);
      if (currentRequest !== requestId.current) return;
      setResults(pricingResponse.results);

      try {
        const sensitivityResponse = await calculateSensitivities({
          ...normalizedParams,
          variable: "spot",
          minimum: normalizedParams.spot * 0.5,
          maximum: normalizedParams.spot * 1.5,
          points: 51,
        });
        if (currentRequest !== requestId.current) return;
        setSensitivityData(sensitivityResponse);
      } catch (err) {
        if (currentRequest === requestId.current) {
          setSensitivityError(err.message || "Unable to calculate sensitivities.");
        }
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || "Unable to calculate the option price.");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Options Pricing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          European option value and Greeks with the Black-Scholes-Merton model.
          Binomial Tree, Monte Carlo and Heston are coming later.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <section className={cardClass}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Option</h2>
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
              {fields.map(([name, label]) => (
                <label key={name} className="block min-w-0">
                  <span className="mb-1.5 block text-sm text-slate-700">
                    {label}
                  </span>
                  <input
                    name={name}
                    type="number"
                    step="any"
                    min={["spot", "strike", "maturity", "volatility"].includes(name) ? "0.00000001" : undefined}
                    required
                    value={params[name]}
                    onChange={handleChange}
                    className="w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                </label>
              ))}
            </div>

            <div role="group" aria-label="Option type">
              <span className="mb-1.5 block text-sm text-slate-700">
                Option type
              </span>
              <div className="grid grid-cols-2 gap-2">
                {["call", "put"].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleOptionType(type)}
                    aria-pressed={params.option_type === type}
                    className={`rounded-lg border min-h-11 px-3 text-sm font-medium lg:min-h-10 capitalize ${
                      params.option_type === type
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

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

            {!results ? (
              <div className="flex min-h-72 flex-col items-center justify-center text-center">
                <TrendingUp size={44} className="mb-4 text-slate-300" />
                <h3 className="text-lg font-medium text-slate-700">
                  Ready to calculate
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Enter the option details, then click Calculate Price.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="border-b border-slate-200 pb-5">
                  <p className="text-sm text-slate-600">
                    European {params.option_type} price
                  </p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {results.price.toFixed(4)}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                  {greekNames.map((greek) => (
                    <div key={greek} className="min-w-0">
                      <dt className="text-sm capitalize text-slate-600">
                        {greek}
                      </dt>
                      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
                        {results[greek].toFixed(4)}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <Info size={16} className="mt-0.5 shrink-0" />
                  <p>
                    Theta is annualized. Vega and Rho are per unit change
                    (divide by 100 for a 1% change).
                  </p>
                </div>
              </div>
            )}
          </section>

          {sensitivityError && (
            <p
              role="alert"
              className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800"
            >
              Sensitivity calculation failed: {sensitivityError}
            </p>
          )}

          {sensitivityData && (
            <section className={cardClass}>
              <SensitivityCharts
                series={sensitivityData.series}
                variable={sensitivityData.variable}
              />
            </section>
          )}
        </div>
      </div>

      <MethodNote tool="options" />
    </div>
  );
}
