'use client';

import { useMemo, useState } from 'react';

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Muted monochrome scale with a soft ink accent at the top end — no bright greens. */
const LEVEL_COLORS = [
  '#ececee', // empty
  '#d4d4d8', // 1
  '#a1a1aa', // 2
  '#71717a', // 3
  '#3f3f46', // 4+
];

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, monthIndex: m - 1, day: d };
}

function formatDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function shiftDateKey(dateKey, deltaDays) {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, monthIndex, day));
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return formatDateKey(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function weekdayIndexSundayStart(dateKey) {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, monthIndex, day)).getUTCDay(); // 0=Sun
}

function todayDateKey() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

function formatDisplayDate(dateKey) {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDuration(seconds) {
  if (!seconds) return null;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function intensityLevel(day) {
  if (!day || !day.count) return 0;
  // Prefer count; bump a level when the day was especially long.
  const hours = (day.movingTimeSeconds || 0) / 3600;
  if (day.count >= 3 || hours >= 2) return 4;
  if (day.count === 2 || hours >= 1) return 3;
  if (hours >= 0.5) return 2;
  return 1;
}

function buildWeeks(dailyActivity) {
  const byDate = new Map((dailyActivity || []).map((d) => [d.date, d]));
  const endKey = todayDateKey();
  // ~12 months, then align to the start of that week (Sunday).
  let startKey = shiftDateKey(endKey, -365);
  startKey = shiftDateKey(startKey, -weekdayIndexSundayStart(startKey));

  const weeks = [];
  let cursor = startKey;
  while (cursor <= endKey) {
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const key = shiftDateKey(cursor, i);
      if (key > endKey) {
        days.push({ date: key, emptyFuture: true, day: null, level: 0 });
      } else {
        const day = byDate.get(key) || null;
        days.push({ date: key, emptyFuture: false, day, level: intensityLevel(day) });
      }
    }
    weeks.push({ start: cursor, days });
    cursor = shiftDateKey(cursor, 7);
  }
  return weeks;
}

function monthLabelsForWeeks(weeks) {
  const labels = [];
  let lastMonth = null;
  weeks.forEach((week, index) => {
    const firstVisible = week.days.find((d) => !d.emptyFuture) || week.days[0];
    const { monthIndex, year } = parseDateKey(firstVisible.date);
    const key = `${year}-${monthIndex}`;
    if (key !== lastMonth) {
      labels.push({ index, label: MONTH_SHORT[monthIndex] });
      lastMonth = key;
    }
  });
  return labels;
}

function cellLabel(cell) {
  if (cell.emptyFuture) return null;
  const dateLabel = formatDisplayDate(cell.date);
  if (!cell.day || cell.day.count === 0) {
    return `${dateLabel}: no activities`;
  }
  const duration = formatDuration(cell.day.movingTimeSeconds);
  const countLabel =
    cell.day.count === 1 ? '1 activity' : `${cell.day.count} activities`;
  const names = (cell.day.activities || [])
    .map((a) => a.name)
    .filter(Boolean)
    .slice(0, 4);
  const namePart = names.length ? ` — ${names.join(', ')}` : '';
  const durationPart = duration ? `, ${duration}` : '';
  return `${dateLabel}: ${countLabel}${durationPart}${namePart}`;
}

export default function StravaHeatmap({ dailyActivity = [] }) {
  const weeks = useMemo(() => buildWeeks(dailyActivity), [dailyActivity]);
  const monthLabels = useMemo(() => monthLabelsForWeeks(weeks), [weeks]);
  const [active, setActive] = useState(null);

  if (!weeks.length) return null;

  const cellSize = 11;
  const gap = 3;
  const labelCol = 28;
  const weekWidth = cellSize + gap;
  const gridWidth = weeks.length * weekWidth - gap;

  return (
    <div className="w-full">
      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <div className="inline-block min-w-full sm:min-w-0" style={{ minWidth: labelCol + gridWidth }}>
          {/* Month labels */}
          <div className="relative mb-2" style={{ marginLeft: labelCol, height: 14, width: gridWidth }}>
            {monthLabels.map(({ index, label }) => (
              <span
                key={`${label}-${index}`}
                className="absolute text-[10px] text-gray-400 leading-none"
                style={{ left: index * weekWidth }}
              >
                {label}
              </span>
            ))}
          </div>

          <div className="flex gap-0">
            {/* Weekday labels */}
            <div
              className="flex flex-col shrink-0"
              style={{ width: labelCol, gap }}
              aria-hidden="true"
            >
              {DAY_LABELS.map((label, i) => (
                <div
                  key={`dow-${i}`}
                  className="text-[10px] text-gray-400 leading-none flex items-center"
                  style={{ height: cellSize }}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Weeks as columns */}
            <div className="flex" style={{ gap }} role="grid" aria-label="Activity heatmap for the last 12 months">
              {weeks.map((week) => (
                <div key={week.start} className="flex flex-col" style={{ gap }} role="row">
                  {week.days.map((cell) => {
                    const label = cellLabel(cell);
                    if (cell.emptyFuture) {
                      return (
                        <div
                          key={cell.date}
                          style={{ width: cellSize, height: cellSize }}
                          aria-hidden="true"
                        />
                      );
                    }
                    const isActive = active === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        role="gridcell"
                        title={label}
                        aria-label={label}
                        onMouseEnter={() => setActive(cell.date)}
                        onMouseLeave={() => setActive(null)}
                        onFocus={() => setActive(cell.date)}
                        onBlur={() => setActive(null)}
                        className="rounded-[2px] p-0 border-0 cursor-default focus:outline-none focus-visible:ring-1 focus-visible:ring-gray-400"
                        style={{
                          width: cellSize,
                          height: cellSize,
                          backgroundColor: LEVEL_COLORS[cell.level],
                          boxShadow: isActive ? '0 0 0 1px #171717' : 'none',
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-xs text-gray-400 min-h-[1.25rem]" aria-live="polite">
          {active
            ? cellLabel(weeks.flatMap((w) => w.days).find((c) => c.date === active))
            : 'Hover or focus a day for details'}
        </p>
        <div className="flex items-center gap-1.5 text-[10px] text-gray-400 shrink-0">
          <span>Less</span>
          {LEVEL_COLORS.map((color, i) => (
            <span
              key={color}
              className="inline-block rounded-[2px]"
              style={{ width: cellSize, height: cellSize, backgroundColor: color }}
              aria-label={`Intensity level ${i}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
