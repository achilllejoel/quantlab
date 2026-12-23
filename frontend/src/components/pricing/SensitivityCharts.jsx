import { useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

const metrics = [
  { key: "price", label: "Option Price" },
  { key: "delta", label: "Delta" },
  { key: "gamma", label: "Gamma" },
  { key: "vega", label: "Vega" },
  { key: "theta", label: "Theta" },
  { key: "rho", label: "Rho" },
];

export default function SensitivityCharts({ series, variable }) {
  const [metric, setMetric] = useState("price");

  if (!series?.length) return null;

  const selectedMetric = metrics.find((m) => m.key === metric);

  const formatValue = (value) =>
    typeof value === "number" ? value.toFixed(4) : value;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">
          Sensitivity Analysis
        </h3>

        <select
          value={metric}
          onChange={(event) => setMetric(event.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 h-11 text-base text-slate-900 lg:h-10 lg:text-sm"
          aria-label="Figure to chart"
        >
          {metrics.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={series}
            margin={{ top: 5, right: 16, bottom: 5, left: 0 }}
          >
            <CartesianGrid stroke="#dce0e7" vertical={false} />

            <XAxis
              dataKey={variable}
              type="number"
              domain={["dataMin", "dataMax"]}
              tick={{ fontSize: 13 }}
              tickMargin={6}
              tickFormatter={(value) => Number(value).toFixed(1)}
            />

            <YAxis
              width={52}
              tick={{ fontSize: 13 }}
              domain={["auto", "auto"]}
              tickFormatter={(value) => Number(value).toFixed(2)}
            />

            <Tooltip
              contentStyle={{ fontSize: 13, borderRadius: 8 }}
              formatter={formatValue}
              labelFormatter={(value) =>
                `${variable}: ${Number(value).toFixed(4)}`
              }
            />

            <Line
              type="monotone"
              dataKey={metric}
              name={selectedMetric.label}
              stroke="#1f5fbf"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-sm text-slate-600">
        Sensitivities calculated using the Black-Scholes-Merton
        analytical model.
      </p>
    </div>
  );
}