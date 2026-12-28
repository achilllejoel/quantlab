import { useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { fetchMarketRates } from "../../api/pricing";
import { fromApiCurve, MAX_CURVE_POINTS } from "./curve";
import { formatDate } from "./format";

const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

export default function CurveEditor({ points, onChange }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ecbCurve, setEcbCurve] = useState(null);
  const rates = points
    .filter((point) => point.rate !== "")
    .map((point) => Number(point.rate));
  const count = points.length === 1 ? "1 point" : `${points.length} points`;
  const range = rates.length
    ? `${count}, ${Math.min(...rates)}% to ${Math.max(...rates)}%`
    : count;
  const summary =
    points.length === 1 && rates.length ? `Flat at ${rates[0]}%` : range;

  // The note disappears as soon as a point is changed.
  const showsEcbCurve = ecbCurve !== null && ecbCurve.points === points;

  async function loadEcbCurve() {
    setLoading(true);
    setError("");
    try {
      const { latest } = (await fetchMarketRates()).curves;
      const loaded = fromApiCurve(latest.points);
      setEcbCurve({ date: latest.date, points: loaded });
      onChange(loaded);
    } catch (err) {
      setError(err.message || "Unable to load the ECB rates.");
    } finally {
      setLoading(false);
    }
  }

  function updatePoint(id, field, value) {
    onChange(
      points.map((point) =>
        point.id === id ? { ...point, [field]: value } : point
      )
    );
  }

  function addPoint() {
    const id = Math.max(0, ...points.map((point) => point.id)) + 1;
    onChange([...points, { id, maturity: "", rate: "" }]);
  }

  return (
    // An invalid point must be visible for the browser to report it.
    <fieldset
      className="min-w-0 rounded-md border border-slate-200"
      onInvalidCapture={() => setOpen(true)}
    >
      <legend className="sr-only">Zero-coupon curve</legend>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
      >
        <span>
          <span className="block text-sm font-medium text-slate-900">
            Zero-coupon curve
          </span>
          <span className="block text-sm text-slate-600">{summary}</span>
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-slate-500 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <div className={open ? "border-t border-slate-200 p-3" : "hidden"}>
      <div className="space-y-2">
        <div className="grid grid-cols-[1fr_1fr_2.75rem] gap-2 text-left text-sm text-slate-600">
          <span>Maturity (years)</span>
          <span>Zero rate (%)</span>
        </div>

        {points.map((point, index) => (
          <div
            key={point.id}
            className="grid grid-cols-[1fr_1fr_2.75rem] items-center gap-2"
          >
            <input
              type="number"
              step="any"
              min="0.001"
              max="100"
              required
              aria-label={`Point ${index + 1} maturity in years`}
              value={point.maturity}
              onChange={(event) =>
                updatePoint(point.id, "maturity", event.target.value)
              }
              className={inputClass}
            />
            <input
              type="number"
              step="any"
              min="-10"
              max="100"
              required
              aria-label={`Point ${index + 1} zero rate in percent`}
              value={point.rate}
              onChange={(event) =>
                updatePoint(point.id, "rate", event.target.value)
              }
              className={inputClass}
            />
            <button
              type="button"
              disabled={points.length === 1}
              aria-label={`Remove point ${index + 1}`}
              onClick={() =>
                onChange(points.filter((item) => item.id !== point.id))
              }
              className="flex h-11 w-11 lg:h-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={addPoint}
          disabled={points.length >= MAX_CURVE_POINTS}
          className="flex items-center gap-1 rounded-md border border-slate-200 min-h-10 px-3 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <Plus size={14} /> Add point
        </button>
        <p className="text-sm text-slate-600">
          Continuously compounded. Keep one point for a flat curve.
        </p>
      </div>
      </div>

      <div className="border-t border-slate-200 px-3 py-2">
        <button
          type="button"
          onClick={loadEcbCurve}
          disabled={loading}
          className="min-h-10 text-sm font-medium text-blue-700 hover:underline disabled:opacity-60 lg:min-h-8"
        >
          {loading ? "Loading..." : "Use latest ECB curve"}
        </button>
        {showsEcbCurve && (
          <p className="text-sm text-slate-600">
            AAA government bonds, {formatDate(ecbCurve.date)}. Source: ECB
            statistics.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </fieldset>
  );
}
