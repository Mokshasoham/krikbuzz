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
        title="Over-by-Over Runs & Run Rate"
        subtitle={`Innings ${activeInnings} momentum chart`}
      />

      <div className="mt-4 h-[230px] w-full">
        {overSummary.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No completed overs yet"
            description="Run progression bars and cumulative run rate will appear as deliveries accumulate."
          />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={overSummary} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis
                dataKey="over"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(148,163,184,0.2)' }}
                tickFormatter={(val) => `O${val}`}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: '#38bdf8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1220',
                  borderColor: 'rgba(148,163,184,0.25)',
                  borderRadius: '0.75rem',
                  fontSize: '12px',
                  color: '#f8fafc',
                }}
                formatter={(value, name) => [
                  name === 'runs' ? `${value} runs` : `${value} RPO`,
                  name === 'runs' ? 'Over Runs' : 'Run Rate',
                ]}
                labelFormatter={(label) => `Over ${label}`}
              />
              <Bar
                yAxisId="left"
                dataKey="runs"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="runRate"
                stroke="#38bdf8"
                strokeWidth={2.2}
                dot={{ r: 3, fill: '#38bdf8' }}
                activeDot={{ r: 5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}
