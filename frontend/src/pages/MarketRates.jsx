import { useEffect, useState } from "react";
import { fetchMarketRates } from "../api/pricing";
import YieldCurveChart from "../components/pricing/YieldCurveChart";
import {
  formatDate,
  formatNumber,
  formatPercent,
} from "../components/pricing/format";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

function formatChange(from, to) {
  // Adding zero turns -0 into 0.
  const change = Math.round((to - from) * 100000) / 10 + 0;
  return `${change > 0 ? "+" : ""}${formatNumber(change, 1)}`;
}

function formatMaturity(maturity) {
  if (maturity < 1) return `${Math.round(maturity * 12)} months`;
  return `${maturity} ${maturity === 1 ? "year" : "years"}`;
}

function getKeyRates({ curves, policy_rates: policy }) {
  const { date, points } = curves.latest;
  const rate = (maturity) =>
    points.find((point) => point.maturity === maturity).rate;

  return [
    ["Euro short-term rate (€STR)", policy.estr],
    ["ECB deposit rate", policy.deposit_facility],
    ["2-year government rate", { rate: rate(2), date }],
    ["10-year government rate", { rate: rate(10), date }],
    ["10-year minus 2-year", { spread: rate(10) - rate(2), date }],
  ].filter(([, value]) => value);
}

export default function MarketRates() {
  const [rates, setRates] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchMarketRates()
      .then((data) => active && setRates(data))
      .catch(
        (err) =>
          active && setError(err.message || "Unable to load the ECB rates.")
      );
    return () => {
      active = false;
    };
  }, [attempt]);

  function handleRetry() {
    setError("");
    setAttempt(attempt + 1);
  }

  const curves = rates?.curves;
  const changes = curves
    ? [
        ["1 month", curves.month_ago],
        ["1 year", curves.year_ago],
      ].filter(([, curve]) => curve)
    : [];

  return (
    <div className="w-full min-w-0 space-y-6 text-left">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Market Rates
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Euro area key rates and the zero-coupon curve of AAA government
          bonds.
        </p>
      </header>

      {!rates && !error && (
        <section className={cardClass} role="status">
          <p className="text-sm text-slate-600">Loading the ECB rates...</p>
        </section>
      )}

      {error && (
        <section className={cardClass}>
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-3 min-h-10 rounded-md border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Try again
          </button>
        </section>
      )}

      {rates && (
        <>
          <section className={cardClass}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
              {getKeyRates(rates).map(([label, { rate, spread, date }]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd>
                    <span className="mt-0.5 block text-xl font-semibold tabular-nums text-slate-900">
                      {spread === undefined
                        ? formatPercent(rate)
                        : `${formatChange(0, spread)} bp`}
                    </span>
                    <span className="block text-sm text-slate-500">
                      {formatDate(date)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={cardClass}>
            <h2 className="mb-5 text-base font-semibold text-slate-900">
              Zero-Coupon Curve
            </h2>
            <YieldCurveChart curves={curves} />
          </section>

          <section className={cardClass}>
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Rates by Maturity
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm tabular-nums">
                <thead className="text-xs text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 text-left font-medium">
                      Maturity
                    </th>
                    <th className="px-3 py-2 font-medium">
                      {formatDate(curves.latest.date)}
                    </th>
                    {changes.map(([label]) => (
                      <th key={label} className="px-3 py-2 font-medium">
                        Over {label} (bp)
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-slate-700">
                  {curves.latest.points.map(({ maturity, rate }, index) => (
                    <tr key={maturity} className="border-b border-slate-100">
                      <td className="px-3 py-2 text-left whitespace-nowrap">
                        {formatMaturity(maturity)}
                      </td>
                      <td className="px-3 py-2">{formatPercent(rate)}</td>
                      {changes.map(([label, curve]) => (
                        <td key={label} className="px-3 py-2">
                          {formatChange(curve.points[index].rate, rate)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="text-base font-semibold text-slate-900">
              About these rates
            </h2>
            <div className="mt-2 max-w-3xl space-y-2 text-sm leading-relaxed text-slate-600">
              <p>
                Source: ECB statistics. The curve covers euro area governments
                rated AAA, with continuous compounding, and comes out each
                business day for the day before. Changes and the 10-year minus
                2-year gap are calculated by QuantLab.
              </p>
              <p>
                To price with this curve, open Bonds, Swaps, Exposure &amp; PFE
                or CVA and choose "Use latest ECB curve". It is a government
                curve, not a swap curve, so swap results are only indicative.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
