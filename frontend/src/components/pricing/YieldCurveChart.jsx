import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { formatDate, formatNumber } from "./format";

const lines = [
  ["latest", "#1f5fbf"],
  ["month_ago", "#c2570c"],
  ["year_ago", "#7c3aed"],
];

export default function YieldCurveChart({ curves }) {
  const shown = lines.filter(([key]) => curves[key]);
  const data = curves.latest.points.map(({ maturity }, index) => ({
    maturity,
    ...Object.fromEntries(
      shown.map(([key]) => [key, curves[key].points[index].rate * 100])
    ),
  }));

  // Gridlines every 0.5%, around all the rates shown.
  const rates = data.flatMap((row) => shown.map(([key]) => row[key]));
  const low = Math.floor(Math.min(...rates) * 2) / 2;
  const high = Math.ceil(Math.max(...rates) * 2) / 2;
  const ticks = Array.from(
    { length: Math.round((high - low) * 2) + 1 },
    (_, index) => low + index / 2
  );

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 5, right: 16, bottom: 5, left: 0 }}
        >
          <CartesianGrid stroke="#dce0e7" vertical={false} />
          <XAxis
            dataKey="maturity"
            type="number"
            domain={[0, 30]}
            ticks={[0, 5, 10, 15, 20, 25, 30]}
            tick={{ fontSize: 13 }}
            tickFormatter={(value) => `${value}y`}
            tickMargin={6}
          />
          <YAxis
            width={52}
            domain={[low, high]}
            ticks={ticks}
            tick={{ fontSize: 13 }}
            tickFormatter={(value) => `${formatNumber(value, 1)}%`}
          />
          <Tooltip
            contentStyle={{ fontSize: 13, borderRadius: 8 }}
            itemSorter={() => 0}
            formatter={(value) => `${formatNumber(Number(value), 3)}%`}
            labelFormatter={(value) => `${value} years`}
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
          {shown.map(([key, color]) => (
            <Line
              key={key}
              type="linear"
              dataKey={key}
              name={formatDate(curves[key].date)}
              stroke={color}
              strokeWidth={2}
              dot={key === "latest" ? { r: 3, fill: color } : false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
