import { Link } from "react-router-dom";
import { ChevronRight, ExternalLink } from "lucide-react";

const LINKEDIN_URL = "https://www.linkedin.com/in/achille-joel-nkwankam";

const groups = [
  {
    title: "Loans and bonds",
    tools: [
      ["Mortgage", "/mortgage", "Monthly payment, total interest and the effect of extra payments."],
      ["Bonds", "/bonds", "Price, yield, duration, convexity and DV01 from a zero-coupon curve."],
    ],
  },
  {
    title: "Derivatives",
    tools: [
      ["Swaps", "/swaps", "Value, par rate and rate sensitivity of an interest rate swap."],
      ["Options", "/options", "European calls and puts with Black-Scholes-Merton, including Greeks."],
    ],
  },
  {
    title: "Counterparty risk",
    tools: [
      ["Exposure & PFE", "/exposure", "What a swap counterparty could owe you before maturity."],
      ["CVA", "/cva", "The cost of that counterparty defaulting, from CDS spreads."],
    ],
  },
  {
    title: "Market data",
    tools: [
      ["Market rates", "/market-rates", "The latest euro government curve and key rates from the ECB."],
    ],
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl py-4 lg:py-10">
      <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-balance text-slate-900 sm:text-4xl">
        Quantitative models, built fast with AI and guided by experience
      </h1>
      <div className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
        <p>
          QuantLab shows how quickly pricing and risk models can go from idea
          to working tool. AI speeds up the coding. The modelling choices draw
          on more than 10 years of developing and implementing quantitative
          models in finance.
        </p>
      </div>

      <div className="mt-6 flex flex-col items-start gap-x-5 gap-y-4 sm:flex-row sm:items-center">
        <a
          href={LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 font-semibold text-white hover:bg-blue-700"
        >
          Contact me on LinkedIn
          <ExternalLink size={16} aria-hidden="true" />
        </a>
        <p className="text-sm text-slate-600">
          <span className="block font-semibold text-slate-900">
            Achille Joel NKWANKAM
          </span>
          Senior Quantitative Developer
        </p>
      </div>

      <div className="mt-10 space-y-8 lg:mt-14">
        {groups.map(({ title, tools }) => (
          <section
            key={title}
            className="grid gap-3 lg:grid-cols-[14rem_minmax(0,1fr)]"
          >
            <h2 className="text-base font-semibold text-slate-900 lg:pt-4">
              {title}
            </h2>
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {tools.map(([name, path, description]) => (
                <li key={path}>
                  <Link
                    to={path}
                    className="group flex items-center gap-4 px-4 py-4 hover:bg-blue-50 sm:px-5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-blue-700">
                        {name}
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                        {description}
                      </span>
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-slate-500" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-10 text-sm text-slate-500">
        These are demonstration models with example market data. Results are
        not financial advice.
      </p>
    </div>
  );
}
