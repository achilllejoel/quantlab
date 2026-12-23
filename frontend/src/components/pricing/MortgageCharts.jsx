import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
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

function formatLegend(value) {
  return <span className="text-sm text-slate-600">{value}</span>;
}

function ChartCard({ title, children }) {
  return (
    <section className={cardClass}>
      <h3 className="mb-5 text-base font-semibold text-slate-900">{title}</h3>
      <div className="h-80 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function MortgageCharts({ yearly, balances, hasExtra }) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <ChartCard title="Payments by Year">
        <BarChart data={yearly} margin={margin}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="year" tick={tick} tickMargin={6} />
          <YAxis width={60} tick={tick} tickFormatter={formatAxis} />
          <Tooltip
            cursor={{ fill: "#f1f5f9" }}
            contentStyle={tooltipStyle}
            itemSorter={() => 0}
            formatter={(value) => formatAmount(Number(value))}
            labelFormatter={(value) => `Year ${value}`}
          />
          <Legend
            verticalAlign="top"
            wrapperStyle={{ paddingBottom: 12 }}
            itemSorter={null}
            formatter={formatLegend}
          />
          <Bar
            dataKey="principal"
            name="Principal"
            stackId="payment"
            fill="#1f5fbf"
            stroke="#ffffff"
            maxBarSize={40}
            isAnimationActive={false}
          />
          <Bar
            dataKey="interest"
            name="Interest"
            stackId="payment"
            fill="#c2570c"
            stroke="#ffffff"
            maxBarSize={40}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartCard>

      <ChartCard title="Remaining Balance">
        <LineChart data={balances} margin={margin}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="year"
            type="number"
            domain={[0, "dataMax"]}
            tick={tick}
            tickCount={6}
            tickFormatter={(value) => `${Number(value.toFixed(1))}y`}
            tickMargin={6}
          />
          <YAxis width={60} tick={tick} tickFormatter={formatAxis} />
          <Tooltip
            contentStyle={tooltipStyle}
            itemSorter={() => 0}
            formatter={(value) => formatAmount(Number(value))}
            labelFormatter={(value) => `After ${Number(value.toFixed(2))} years`}
          />
          {hasExtra && (
            <Legend
              verticalAlign="top"
              wrapperStyle={{ paddingBottom: 12 }}
              iconType="plainline"
              itemSorter={null}
              formatter={formatLegend}
            />
          )}
          <Line
            type="linear"
            dataKey="balance"
            name={hasExtra ? "With extra" : "Balance"}
            stroke="#1f5fbf"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
          {hasExtra && (
            <Line
              type="linear"
              dataKey="standard_balance"
              name="Without extra"
              stroke="#64748b"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ChartCard>
    </div>
  );
}
