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
import { formatWhole } from "./format";

export default function BuyVsRentChart({ data, horizon }) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 5, right: 16, bottom: 5, left: 0 }}
        >
          <CartesianGrid stroke="#dce0e7" vertical={false} />
          <XAxis
            dataKey="year"
            type="number"
            domain={[0, "dataMax"]}
            tick={{ fontSize: 13 }}
            tickCount={7}
            tickFormatter={(value) => `${value}y`}
            tickMargin={6}
          />
          <YAxis
            width={56}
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
            itemSorter={() => 0}
            formatter={(value) => formatWhole(Number(value))}
            labelFormatter={(value) => `After ${value} years`}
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
          <ReferenceLine x={horizon} stroke="#64748b" strokeDasharray="4 4" />
          <Line
            type="linear"
            dataKey="buy_wealth"
            name="Buying"
            stroke="#1f5fbf"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          <Line
            type="linear"
            dataKey="rent_wealth"
            name="Renting"
            stroke="#c2570c"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
