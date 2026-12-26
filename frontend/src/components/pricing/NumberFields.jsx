const inputClass =
  "w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100";

// Each field is [name, label, min, max, step].
export default function NumberFields({ fields, values, onChange }) {
  return (
    <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4">
      {fields.map(([name, label, min, max, step]) => (
        <label key={name} className="block min-w-0">
          <span className="mb-1.5 block text-sm text-slate-700">{label}</span>
          <input
            name={name}
            type="number"
            step={step}
            min={min}
            max={max}
            required
            value={values[name]}
            onChange={onChange}
            className={inputClass}
          />
        </label>
      ))}
    </div>
  );
}
