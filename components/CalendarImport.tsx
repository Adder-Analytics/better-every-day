'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { addDaysStr, formatDayLabel, formatTimeRange, formatTime, todayStr } from '@/lib/planner'
import { parseCalendar, type CalendarEvent } from '@/lib/ics'
import { useHour12 } from '@/lib/timeformat'

// A look at what a calendar file (.ics) holds for the next two weeks, before
// any of it is added. Each event is a row to keep or leave out: timed events
// start ticked, all-day ones (holidays, birthdays, trips) and anything that
// already ended today start unticked, and events added from this file before
// show as already added. Nothing changes until "Add" is pressed.

export const IMPORT_DAYS = 14

function CalendarIcon({ className }: { className?: string }) {
  // Heroicons: calendar-days.
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-6h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008ZM9.75 15h.008v.008H9.75V15Zm0 2.25h.008v.008H9.75v-.008ZM7.5 15h.008v.008H7.5V15Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z" />
    </svg>
  )
}

function dayHeading(date: string, today: string): string {
  if (date === today) return 'Today'
  const label = formatDayLabel(date)
  const [y, m, d] = date.split('-').map(Number)
  const dateText = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return label === 'Tomorrow' ? `Tomorrow · ${dateText}` : label.includes(' ') ? label : `${label} · ${dateText}`
}

export default function CalendarImport({
  fileName,
  text,
  existingKeys,
  onAdd,
  onClose,
}: {
  fileName: string
  text: string
  existingKeys: Set<string>
  onAdd: (events: CalendarEvent[]) => void
  onClose: () => void
}) {
  const hour12 = useHour12()
  const panelRef = useRef<HTMLDivElement>(null)
  // The file is read once, against the day it was opened on.
  const [today] = useState(todayStr)
  const [now] = useState(() => Date.now())
  const parsed = useMemo(() => {
    try {
      return { ...parseCalendar(text, today, IMPORT_DAYS), error: null as string | null }
    } catch (e) {
      return { events: [] as CalendarEvent[], total: 0, error: e instanceof Error ? e.message : 'That file could not be read.' }
    }
  }, [text, today])
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(parsed.events.filter(e => e.startMin !== null && e.endEpoch > now && !existingKeys.has(e.key)).map(e => e.key))
  )
  const [added, setAdded] = useState<number | null>(null)

  const addable = parsed.events.filter(e => !existingKeys.has(e.key))
  const chosen = addable.filter(e => picked.has(e.key))
  const allPicked = addable.length > 0 && chosen.length === addable.length

  const groups = useMemo(() => {
    const byDate = new Map<string, CalendarEvent[]>()
    for (const e of parsed.events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
    return [...byDate.entries()]
  }, [parsed.events])

  const toggle = (key: string) =>
    setPicked(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const confirm = () => {
    if (chosen.length === 0) return
    onAdd(chosen)
    setAdded(chosen.length)
  }

  // Esc closes; Enter adds (or closes once added). Caught in the capture phase
  // so the planner's own shortcuts don't fire underneath the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        if (added !== null || chosen.length === 0) onClose()
        else confirm()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  const lastDay = addDaysStr(IMPORT_DAYS - 1)
  const [ly, lm, ld] = lastDay.split('-').map(Number)
  const lastDayText = new Date(ly, lm - 1, ld).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:px-4 sm:pt-[10vh]" role="dialog" aria-modal="true" aria-label="Add events from a calendar file">
      <button
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-zinc-900/25 dark:bg-black/50 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl sm:max-h-[78vh] sm:rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl shadow-zinc-900/20 dark:shadow-black/50 outline-none animate-[palette-in_120ms_ease-out] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              {added !== null ? 'Added to your planner' : 'Add events from a calendar'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-zinc-400" title={fileName}>
              {fileName} · today to {lastDayText}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 flex items-center rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {added !== null ? (
          <div className="px-4 pb-4 pt-6 text-center animate-[palette-in_140ms_ease-out]">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
              </svg>
            </span>
            <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
              Added {added} {added === 1 ? 'event' : 'events'}.
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-zinc-400">
              Events stay on their own day: one left unchecked doesn&rsquo;t carry over like a task does.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-[background-color,transform] duration-100 hover:bg-zinc-700 active:scale-[0.98] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Done
            </button>
          </div>
        ) : parsed.error || parsed.events.length === 0 ? (
          <div className="px-4 pb-5 pt-6 text-center">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              <CalendarIcon className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
              {parsed.error ?? (parsed.total === 0 ? 'This file has no events in it.' : 'Nothing in this file falls in the next two weeks.')}
            </p>
            {!parsed.error && parsed.total > 0 && (
              <p className="mt-1 text-xs text-zinc-400">
                It has {parsed.total} {parsed.total === 1 ? 'event' : 'events'}, all earlier or later.
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Close
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between px-4 pt-2.5 pb-1">
              <span className="text-xs text-zinc-400 tabular-nums">
                {parsed.events.length} {parsed.events.length === 1 ? 'event' : 'events'}
                {addable.length < parsed.events.length && ` · ${parsed.events.length - addable.length} already added`}
              </span>
              {addable.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPicked(allPicked ? new Set() : new Set(addable.map(e => e.key)))}
                  className="rounded-md px-1.5 py-1 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  {allPicked ? 'Select none' : 'Select all'}
                </button>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
              {groups.map(([date, events]) => (
                <section key={date} className="pt-2">
                  <h3 className="sticky top-0 z-10 bg-white/95 dark:bg-zinc-900/95 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400 backdrop-blur-sm">
                    {dayHeading(date, today)}
                  </h3>
                  <ul>
                    {events.map(e => {
                      const already = existingKeys.has(e.key)
                      const on = already || picked.has(e.key)
                      const over = e.endEpoch <= now
                      return (
                        <li key={e.key}>
                          <label
                            className={`flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${
                              already ? 'cursor-default opacity-50' : 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={on}
                              disabled={already}
                              onChange={() => toggle(e.key)}
                              className="h-4 w-4 shrink-0 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-white"
                            />
                            <span className="w-[7.5rem] shrink-0 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                              {e.startMin === null
                                ? 'All day'
                                : e.durationMin > 0
                                  ? formatTimeRange(e.startMin, Math.min(e.durationMin, 1440 - e.startMin), hour12)
                                  : formatTime(e.startMin, hour12)}
                            </span>
                            <span className={`min-w-0 flex-1 truncate text-sm ${over && !already ? 'text-zinc-400 dark:text-zinc-500' : 'text-zinc-800 dark:text-zinc-100'}`} title={e.title}>
                              {e.title}
                            </span>
                            {already ? (
                              <span className="shrink-0 text-[11px] text-zinc-400">Added</span>
                            ) : over ? (
                              <span className="shrink-0 text-[11px] text-zinc-400">Ended</span>
                            ) : null}
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <div className="flex items-center gap-2 border-t border-zinc-100 dark:border-zinc-800 px-4 py-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={chosen.length === 0}
                className="ml-auto rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-[background-color,transform] duration-100 hover:bg-zinc-700 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {chosen.length === 0 ? 'Add events' : `Add ${chosen.length} ${chosen.length === 1 ? 'event' : 'events'}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
