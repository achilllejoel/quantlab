import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { formatAmount } from "./format";

export default function ExposureChart({ data, pfeLabel }) {
  const lines = [
    ["pfe", pfeLabel, "#1f5fbf"],
    ["expected_exposure", "Expected exposure", "#c2570c"],
    ["negative_exposure", "Negative exposure", "#7c3aed"],
  ];

  return (
    <div className="space-y-5">
      <h3 className="text-base font-semibold text-slate-900">
        Exposure Profile
      </h3>

      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 5, right: 16, bottom: 5, left: 0 }}
          >
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="time"
              type="number"
              domain={[0, "dataMax"]}
              tick={{ fontSize: 13 }}
              tickCount={6}
              tickFormatter={(value) => `${Number(value.toFixed(2))}y`}
              tickMargin={6}
            />
            <YAxis
              width={52}
              tick={{ fontSize: 13 }}
              tickFormatter={(value) =>
                Number(value).toLocaleString("en-US", {
                  notation: "compact",
                  maximumFractionDigits: 2,
                })
              }
            />
            <Tooltip
              contentStyle={{ fontSize: 13, borderRadius: 8 }}
              itemStyle={{ padding: 0 }}
              itemSorter={() => 0}
              formatter={(value) => formatAmount(Number(value))}
              labelFormatter={(value) => `Year ${Number(value).toFixed(2)}`}
            />
            <Legend
              verticalAlign="top"
              wrapperStyle={{ paddingBottom: 12 }}
              iconType="plainline"
              itemSorter={null}
              formatter={(value) => (
                <span className="text-sm text-slate-600">{value}</span>
              )}
            />
            <ReferenceLine y={0} stroke="#94a3b8" />
            {lines.map(([key, name, color]) => (
              <Line
                key={key}
                type="linear"
                dataKey={key}
                name={name}
                stroke={color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
