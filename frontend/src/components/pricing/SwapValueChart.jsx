import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { formatNumber } from "./format";

export default function SwapValueChart({ data }) {
  return (
    <div className="space-y-5">
      <h3 className="text-base font-semibold text-slate-900">
        Swap Value After a Parallel Curve Shift (bp)
      </h3>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 5, right: 16, bottom: 5, left: 0 }}
          >
            <CartesianGrid stroke="#dce0e7" vertical={false} />
            <XAxis
              dataKey="shift_bp"
              type="number"
              domain={["dataMin", "dataMax"]}
              tick={{ fontSize: 13 }}
              ticks={[-300, -200, -100, 0, 100, 200, 300]}
              tickMargin={6}
            />
            <YAxis
              width={52}
              domain={["auto", "auto"]}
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
              formatter={(value) => formatNumber(Number(value), 2)}
              labelFormatter={(value) => `Shift: ${value} bp`}
            />
            <ReferenceLine x={0} stroke="#94a3b8" />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Line
              type="monotone"
              dataKey="npv"
              name="Net present value"
              stroke="#1f5fbf"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
