import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { KeyResult } from '@/db/schema';
import { useActuals } from '../hooks/useActuals';
import { buildChartData } from '../lib/forecast';
import { formatUnit, formatUnitCompact } from '../lib/units';

type ForecastChartProps = {
  kr: KeyResult;
  year: number;
};

const BRAND_NAVY = '#003049';
const BRAND_ORANGE = '#F77F00';
const BRAND_NAVY_SOFT = '#27425C';

export function ForecastChart({ kr, year }: ForecastChartProps) {
  const { entries } = useActuals(kr.id ?? null, year);
  const data = buildChartData({
    actuals: entries,
    targetCents: kr.targetValue,
    fyfCents: kr.fyfValue,
    budgetCents: kr.budgetValue,
  });
  const hasBudget = kr.budgetValue != null;

  return (
    <div className="rounded-2xl bg-brand-white p-6 shadow-sm ring-1 ring-brand-navy/5">
      <header className="mb-4">
        <h3 className="text-base font-semibold text-brand-navy">Evolução acumulada — {year}</h3>
        <p className="mt-0.5 text-xs text-brand-navy-soft">
          Meta vs. realizado vs. FYF, acumulados mês a mês.
        </p>
      </header>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
            <CartesianGrid stroke="#00304912" strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              tick={{ fill: BRAND_NAVY_SOFT, fontSize: 12 }}
              axisLine={{ stroke: '#00304920' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v: number) => formatUnitCompact(v, kr.unit)}
              tick={{ fill: BRAND_NAVY_SOFT, fontSize: 12 }}
              axisLine={{ stroke: '#00304920' }}
              tickLine={false}
              width={80}
            />
            <Tooltip
              formatter={(value: number | string | Array<number | string>) => {
                if (typeof value !== 'number') return ['—', ''];
                return [formatUnit(value, kr.unit), ''];
              }}
              labelFormatter={(label: string) => `Acumulado até ${label}`}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid #00304915',
                fontSize: 12,
              }}
              labelStyle={{ color: BRAND_NAVY, fontWeight: 600 }}
            />
            <Legend
              wrapperStyle={{ fontSize: 12, color: BRAND_NAVY }}
              iconType="plainline"
            />
            <Line
              type="monotone"
              dataKey="target"
              name="Meta"
              stroke={BRAND_NAVY}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="fyf"
              name="FYF"
              stroke={BRAND_NAVY}
              strokeWidth={1.5}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4 }}
            />
            {hasBudget && (
              <Line
                type="monotone"
                dataKey="budget"
                name="Orçado"
                stroke={BRAND_NAVY_SOFT}
                strokeWidth={1.5}
                strokeDasharray="2 3"
                dot={false}
                activeDot={{ r: 4 }}
              />
            )}
            <Line
              type="monotone"
              dataKey="actual"
              name="Realizado"
              stroke={BRAND_ORANGE}
              strokeWidth={2.5}
              dot={{ r: 3, fill: BRAND_ORANGE }}
              activeDot={{ r: 5 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
