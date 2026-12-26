import { BarChart3 } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, EmptyState, SectionTitle } from './UI.jsx';

export function RunRateChart({ match }) {
  const activeInnings = match?.innings || 1;
  const overSummary = match?.inningsSummary?.[activeInnings]?.overSummary || [];

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={BarChart3}
        tone="sky"
        title="Over-by-Over Runs & Run Rate"
        subtitle={`Innings ${activeInnings} scoring momentum`}
        action={
          overSummary.length > 0 ? (
            <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-emerald-500" />
                Runs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                RPO
              </span>
            </div>
          ) : null
        }
      />

      <div className="mt-4 h-[235px] w-full">
        {overSummary.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No completed overs yet"
            description="Run progression bars and cumulative run rate will populate as deliveries accumulate."
          />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={overSummary} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis
                dataKey="over"
                tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={{ stroke: 'rgba(148,163,184,0.18)' }}
                tickLine={false}
                tickFormatter={(val) => `O${val}`}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: '#38bdf8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                contentStyle={{
                  backgroundColor: '#131821',
                  borderColor: 'rgba(148,163,184,0.25)',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono',
                  color: '#f8fafc',
                }}
                formatter={(value, name) => [
                  name === 'runs' ? `${value} runs` : `${value} RPO`,
                  name === 'runs' ? 'Over Runs' : 'Run Rate',
                ]}
                labelFormatter={(label) => `OVER ${label}`}
              />
              <Bar
                yAxisId="left"
                dataKey="runs"
                fill="#16a34a"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="runRate"
                stroke="#38bdf8"
                strokeWidth={2.2}
                dot={{ r: 2.5, fill: '#131821', stroke: '#38bdf8', strokeWidth: 2 }}
                activeDot={{ r: 5, fill: '#38bdf8', stroke: '#131821', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
