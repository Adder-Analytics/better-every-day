'use client'

import { useState, type ReactNode } from 'react'
import type { Task } from '@/lib/planner'
import { activityInsights, yearInsights, yearsWithActivity, WEEKDAY_ABBR } from '@/lib/planner'

// Full weekday names, for the busiest-day tooltip (the tile itself shows the
// short form so the four tiles stay the same width).
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// One tile in the summary strip: a value on top, a quiet label beneath, and a
// tooltip spelling out exactly what the number means. Values are tabular so the
// row of four aligns cleanly.
function Stat({ value, label, title }: { value: string; label: string; title: string }) {
  return (
    <div title={title} className="px-0.5 py-1">
      <p className="text-xl font-semibold tabular-nums text-zinc-900 dark:text-white leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-zinc-400">{label}</p>
    </div>
  )
}

// A plain summary of the last 30 days — how much got done, on how many days,
// which weekday carried the most, and the longest run in a row. It reads the
// completion history the planner already keeps, so nothing is stored
// differently; the calendar below shows the same window's day-by-day shape.
function RecentStats({ tasks, tabs }: { tasks: Task[]; tabs: ReactNode }) {
  const { windowDays, total, activeDays, busiestDow, busiestCount, bestStreak } = activityInsights(tasks)

  const busy = busiestDow != null ? WEEKDAY_ABBR[busiestDow] : '—'

  return (
    <>
      {tabs}
      <div className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
        <Stat
          value={String(total)}
          label={total === 1 ? 'task done' : 'tasks done'}
          title={`${total} task${total === 1 ? '' : 's'} completed in the last ${windowDays} days`}
        />
        <Stat
          value={`${activeDays}`}
          label={activeDays === 1 ? 'active day' : 'active days'}
          title={`${activeDays} of the last ${windowDays} days had at least one task completed`}
        />
        <Stat
          value={busy}
          label="busiest day"
          title={
            busiestDow != null
              ? `${WEEKDAY_FULL[busiestDow]} carried the most — ${busiestCount} task${busiestCount === 1 ? '' : 's'}`
              : 'The weekday you complete the most tasks on'
          }
        />
        <Stat
          value={`${bestStreak}`}
          label={bestStreak === 1 ? 'day in a row' : 'days in a row'}
          title={`Your longest run of days in a row with a task completed, within the last ${windowDays} days`}
        />
      </div>
    </>
  )
}

// One calendar year: the same four tiles, with the busiest month in place of
// the busiest weekday, and a bar for each month underneath. Counts sit above
// the bars so they read on a touch screen without a tooltip.
function YearStats({ tasks, year, tabs }: { tasks: Task[]; year: number; tabs: ReactNode }) {
  const { total, activeDays, months, busiestMonth, bestStreak } = yearInsights(tasks, year)
  const max = Math.max(1, ...months)
  const now = new Date()
  const thisYear = now.getFullYear()
  return (
    <>
      {tabs}
      <div className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
        <Stat
          value={String(total)}
          label={total === 1 ? 'task done' : 'tasks done'}
          title={`${total} task${total === 1 ? '' : 's'} completed in ${year}${year === thisYear ? ' so far' : ''}`}
        />
        <Stat
          value={String(activeDays)}
          label={activeDays === 1 ? 'active day' : 'active days'}
          title={`${activeDays} day${activeDays === 1 ? '' : 's'} in ${year} had at least one task completed`}
        />
        <Stat
          value={busiestMonth != null ? MONTH_ABBR[busiestMonth] : '—'}
          label="busiest month"
          title={
            busiestMonth != null
              ? `${MONTH_FULL[busiestMonth]} carried the most — ${months[busiestMonth]} task${months[busiestMonth] === 1 ? '' : 's'}`
              : 'The month you completed the most tasks in'
          }
        />
        <Stat
          value={String(bestStreak)}
          label={bestStreak === 1 ? 'day in a row' : 'days in a row'}
          title={`Your longest run of days in a row with a task completed, within ${year}`}
        />
      </div>
      <ol className="mt-4 grid grid-cols-12 gap-1" aria-label={`Tasks done each month of ${year}`}>
        {months.map((count, m) => {
          const future = year > thisYear || (year === thisYear && m > now.getMonth())
          const pct = count === 0 ? 0 : Math.max(6, Math.round((count / max) * 100))
          return (
            <li
              key={m}
              className="flex flex-col items-center"
              title={future ? MONTH_FULL[m] : `${MONTH_FULL[m]}: ${count} task${count === 1 ? '' : 's'}`}
            >
              <span className="sr-only">{`${MONTH_FULL[m]}: ${future ? 'not yet' : `${count} done`}`}</span>
              <span
                aria-hidden
                className={`h-3.5 text-[10px] leading-none tabular-nums ${
                  m === busiestMonth ? 'font-medium text-zinc-700 dark:text-zinc-200' : 'text-zinc-400'
                }`}
              >
                {count > 0 ? count : ''}
              </span>
              <span aria-hidden className="mt-1 flex h-14 w-full items-end overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-800/70">
                {pct > 0 && (
                  <span
                    className="block w-full rounded-md bg-emerald-400 dark:bg-emerald-500 transition-[height] duration-300 ease-out"
                    style={{ height: `${pct}%` }}
                  />
                )}
              </span>
              <span aria-hidden className={`mt-1 text-[10px] ${future ? 'text-zinc-300 dark:text-zinc-700' : 'text-zinc-400'}`}>
                {MONTH_ABBR[m].charAt(0)}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

// The summary card at the top of History. It opens on the last 30 days; a
// segmented control switches to any calendar year with completions on record,
// so a year can be looked back on as a whole. Nothing is stored differently.
export default function HistoryStats({ tasks }: { tasks: Task[] }) {
  const recentTotal = activityInsights(tasks).total
  const years = yearsWithActivity(tasks)
  const [view, setView] = useState<'recent' | number>('recent')

  // Nothing on record at all: History's own empty state covers it.
  if (years.length === 0) return null

  // Fall back to the newest year when the last 30 days are empty, and to the
  // recent view if a picked year is no longer on record.
  const active: 'recent' | number =
    view === 'recent' ? (recentTotal > 0 ? 'recent' : years[0]) : years.includes(view) ? view : 'recent'

  const options: { key: 'recent' | number; label: string }[] = [
    ...(recentTotal > 0 ? [{ key: 'recent' as const, label: 'Last 30 days' }] : []),
    ...years.map(y => ({ key: y, label: String(y) })),
  ]

  const tabs = (
    <div role="tablist" aria-label="Summary period" className="-mx-1 mb-2.5 flex flex-wrap items-center gap-1">
      {options.map(o => {
        const selected = o.key === active
        return (
          <button
            key={String(o.key)}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => setView(o.key)}
            className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
              selected
                ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white'
                : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3">
      {active === 'recent' ? (
        <RecentStats tasks={tasks} tabs={tabs} />
      ) : (
        <YearStats tasks={tasks} year={active} tabs={tabs} />
      )}
    </div>
  )
}
