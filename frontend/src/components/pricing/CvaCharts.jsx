import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { formatAmount } from "./format";

const cardClass =
  "min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

const margin = { top: 5, right: 20, bottom: 5, left: 0 };
const tick = { fontSize: 13 };
const tooltipStyle = { fontSize: 13, borderRadius: 8 };

function formatAxis(value) {
  return Number(value).toLocaleString("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  });
}

function ChartCard({ title, children }) {
  return (
    <section className={cardClass}>
      <h3 className="mb-5 text-base font-semibold text-slate-900">{title}</h3>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function CvaCharts({ yearly, spreadCurve, spreadBp }) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <ChartCard title="CVA by Year of Default">
        <BarChart data={yearly} margin={margin}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="year" tick={tick} tickMargin={6} />
          <YAxis width={60} tick={tick} tickFormatter={formatAxis} />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            contentStyle={tooltipStyle}
            formatter={(value) => formatAmount(Number(value))}
            labelFormatter={(value) => `Year ${value}`}
          />
          <Bar
            dataKey="cva"
            name="CVA"
            fill="#1f5fbf"
            maxBarSize={40}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartCard>

      <ChartCard title="CVA by Counterparty Spread (bp)">
        <LineChart data={spreadCurve} margin={margin}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="spread_bp"
            type="number"
            domain={[0, "dataMax"]}
            tick={tick}
            tickCount={6}
            tickFormatter={(value) => Math.round(value)}
            tickMargin={6}
          />
          <YAxis width={60} tick={tick} tickFormatter={formatAxis} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => formatAmount(Number(value))}
            labelFormatter={(value) => `Spread: ${Math.round(value)} bp`}
          />
          <ReferenceLine x={spreadBp} stroke="#64748b" strokeDasharray="4 4" />
          <Line
            type="linear"
            dataKey="cva"
            name="CVA"
            stroke="#1f5fbf"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartCard>
    </div>
  );
}
