const fields = [
  ["notional", "Notional", "0.01", "1000000000000"],
  ["fixed_rate", "Fixed rate (%)", "-10", "100"],
  ["maturity", "Maturity (years)", "0.01", "100"],
];

const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

const frequencyFields = [
  ["fixed_frequency", "Fixed leg"],
  ["floating_frequency", "Floating leg"],
];

const positions = [
  ["payer", "Pay fixed"],
  ["receiver", "Receive fixed"],
];

export default function SwapFields({
  params,
  onChange,
  onPositionChange,
  maxMaturity = "100",
}) {
  return (
    <>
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
              max={name === "maturity" ? maxMaturity : max}
              required
              value={params[name]}
              onChange={onChange}
              className={inputClass}
            />
          </label>
        ))}

        {frequencyFields.map(([name, label]) => (
          <label key={name} className="block min-w-0">
            <span className="mb-1.5 block text-sm text-slate-700">
              {label}
            </span>
            <select
              name={name}
              value={params[name]}
              onChange={onChange}
              className={inputClass}
            >
              <option value="1">Annual</option>
              <option value="2">Semiannual</option>
              <option value="4">Quarterly</option>
            </select>
          </label>
        ))}
      </div>

      <div role="group" aria-label="Position">
        <span className="mb-1.5 block text-sm text-slate-700">
          Position
        </span>
        <div className="grid grid-cols-2 gap-2">
          {positions.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => onPositionChange(value)}
              aria-pressed={params.position === value}
              className={`rounded-lg border min-h-11 px-3 text-sm font-medium lg:min-h-10 ${
                params.position === value
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
