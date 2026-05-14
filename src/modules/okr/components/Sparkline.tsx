import { Line, LineChart, ResponsiveContainer } from 'recharts';
import type { KeyResult } from '@/db/schema';
import { useActuals } from '../hooks/useActuals';
import { buildChartData } from '../lib/forecast';

type SparklineProps = {
  kr: KeyResult;
  year: number;
};

const BRAND_NAVY = '#003049';
const BRAND_ORANGE = '#F77F00';

export function Sparkline({ kr, year }: SparklineProps) {
  const { entries } = useActuals(kr.id ?? null, year);
  const data = buildChartData({
    actuals: entries,
    targetCents: kr.targetValue,
    fyfCents: kr.fyfValue,
    budgetCents: kr.budgetValue,
  });

  return (
    <div className="h-10 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey="target"
            stroke={BRAND_NAVY}
            strokeWidth={1}
            strokeOpacity={0.4}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke={BRAND_ORANGE}
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
