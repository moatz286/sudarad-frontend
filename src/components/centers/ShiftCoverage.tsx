import { useTranslation } from 'react-i18next';
import type { DayCoverage } from '../../api/centerRoom';

const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const cellClass = (count: number, dayHasShifts: boolean) => {
  if (count === 0) return dayHasShifts ? 'bg-rose-300' : 'bg-slate-100';
  if (count === 1) return 'bg-emerald-500';
  return 'bg-amber-400';
};

/**
 * Seven 24-hour bars showing how many room members are on shift each hour,
 * with a plain sentence for every day that doesn't add up to exactly 24 hours.
 */
export const ShiftCoverage = ({ coverageByModality }: { coverageByModality: Record<string, DayCoverage[]> }) => {
  const { t } = useTranslation(['centerRoom']);
  const types = Object.keys(coverageByModality);
  if (types.length === 0) return null;
  const showHeading = types.length > 1 || types[0] !== 'ALL';

  return (
    <div className="space-y-4">
      {types.map((type) => (
        <ShiftCoverageChart
          key={type}
          coverage={coverageByModality[type]}
          heading={showHeading
            ? (t('centerRoom:schedule.coverageFor', { type: t(`centerRoom:schedule.scanType${type === 'ALL' ? 'All' : type}`) }) as string)
            : undefined}
          testPrefix={type === 'ALL' ? '' : `${type}-`}
        />
      ))}
    </div>
  );
};

const ShiftCoverageChart = ({ coverage, heading, testPrefix }: { coverage: DayCoverage[]; heading?: string; testPrefix: string }) => {
  const { t } = useTranslation(['centerRoom']);
  const days = coverage.filter((day) => day.hours.length === 24);
  if (days.length === 0) return null;

  return (
    <section aria-label={t('centerRoom:schedule.coverageTitle') as string} className="mb-4 rounded-xl border border-slate-200 p-3">
      <h3 className="text-sm font-semibold text-slate-700">{heading ?? t('centerRoom:schedule.coverageTitle')}</h3>
      <p className="mb-3 text-xs text-slate-500">{t('centerRoom:schedule.coverageHint')}</p>
      <div className="space-y-1.5" dir="ltr">
        {days.map((day) => {
          const dayHasShifts = day.hours.some((count) => count > 0);
          const label = t(`centerRoom:schedule.days.${dayKeys[day.weekday]}`);
          return (
            <div key={day.weekday} className="flex items-center gap-2" data-testid={`coverage-day-${testPrefix}${day.weekday}`}>
              <span className="w-12 shrink-0 text-xs text-slate-600">{label}</span>
              <div className="grid flex-1 grid-cols-[repeat(24,minmax(0,1fr))] gap-px overflow-hidden rounded">
                {day.hours.map((count, hour) => (
                  <span
                    key={hour}
                    title={`${String(hour).padStart(2, '0')}:00 — ${count}`}
                    className={`h-4 ${cellClass(count, dayHasShifts)}`}
                  />
                ))}
              </div>
            </div>
          );
        })}
        <div className="flex justify-between ps-14 text-[10px] text-slate-400" aria-hidden>
          <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
        </div>
      </div>
      <ul className="mt-3 space-y-1 text-xs">
        {days.map((day) => {
          const label = t(`centerRoom:schedule.days.${dayKeys[day.weekday]}`);
          const dayHasShifts = day.hours.some((count) => count > 0);
          if (!dayHasShifts) return null;
          if (day.uncoveredHours > 0) {
            return (
              <li key={day.weekday} className="text-rose-700" data-testid={`coverage-gap-${testPrefix}${day.weekday}`}>
                {t('centerRoom:schedule.gapWarning', { day: label, count: day.uncoveredHours })}
              </li>
            );
          }
          if (day.overlapHours > 0) {
            return (
              <li key={day.weekday} className="text-amber-700" data-testid={`coverage-overlap-${testPrefix}${day.weekday}`}>
                {t('centerRoom:schedule.overlapNote', { day: label, count: day.overlapHours })}
              </li>
            );
          }
          return (
            <li key={day.weekday} className="text-emerald-700">
              {t('centerRoom:schedule.fullDay', { day: label })}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default ShiftCoverage;
