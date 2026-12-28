import { methodNotes } from "./methodNotes";

const parts = [
  ["method", "How it works"],
  ["limits", "Limits"],
  ["checks", "How it was checked"],
];

export default function MethodNote({ tool }) {
  const note = methodNotes[tool];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-slate-900">
        Method and limits
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        A demonstration model, not for real pricing, risk or lending decisions.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-3">
        {parts.map(([key, title]) => (
          <div key={key} className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <ul className="mt-2 list-disc space-y-2 pl-4 text-sm leading-relaxed text-slate-600 marker:text-slate-300">
              {note[key].map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
