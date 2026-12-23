const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

const labelClass = "mb-1.5 block text-sm text-slate-700";

// Each field is [name, label, max] for a number,
// or [name, label, [[value, text], ...]] for a list.
export default function SimulationFields({ fields, params, onChange }) {
  return (
    <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4">
      {fields.map(([name, label, limit]) => (
        <label key={name} className="block min-w-0">
          <span className={labelClass}>{label}</span>
          {Array.isArray(limit) ? (
            <select
              name={name}
              value={params[name]}
              onChange={onChange}
              className={inputClass}
            >
              {limit.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          ) : (
            <input
              name={name}
              type="number"
              step="any"
              min="0"
              max={limit}
              required
              value={params[name]}
              onChange={onChange}
              className={inputClass}
            />
          )}
        </label>
      ))}
    </div>
  );
}
