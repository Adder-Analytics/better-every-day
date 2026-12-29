'use client'

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type Task, type RepeatRule, type Subtask, loadPlanner, savePlanner, newTask, parseQuickAdd, todayStr, tomorrowStr, formatDate, formatDayLabel, formatDue, formatDueDated, formatPastDayLabel, formatRepeatDays, formatInterval, formatTimesPerWeek, formatAfterDone, monthlyLabel, formatDuration, formatTime, formatTimeRange, formatStartsIn, formatOverdue, formatTimeLeft, formatPlanText, formatStandupText, splitTimesOfDay, readTitleEdit, applyTitleEdit, routineStart, describeTitleEdit, timeBlockConflicts, catchUpShift, fitIntoDay, FIT_DEFAULT_MIN, projectFinish, currentMin, toggledToday, tappedToday, countedBack, formatCountTarget, isWaiting, readWaiting, isCalendarEvent, stepsOn, greeting, isDueOn, isCompletedOn, isSkippedOn, activityStreak, mergeTasks, serializeExport, exportFilename, PLANNER_VERSION } from '@/lib/planner'
import { useHour12, isHour12, timeFormatStore } from '@/lib/timeformat'
import { useWeekStart, weekStartStore } from '@/lib/weekstart'
import { type FocusLog, loadFocusLog, addFocusSeconds, focusSeconds, daySeconds, formatFocus } from '@/lib/focuslog'
import { tasksToICS, icsFilename } from '@/lib/calendar'
import DayPrintSheet from '@/components/DayPrintSheet'
import DayMenu, { type DayMenuItem } from '@/components/DayMenu'
import { type Theme, themeStore } from '@/lib/theme'
import { extractTags, stripTags, hasTag } from '@/lib/tags'
import { resolveTagClasses, useTagColors } from '@/lib/tagcolors'
import { loadDraft, saveDraft } from '@/lib/draft'
import TaskItem from '@/components/TaskItem'
import TagChip from '@/components/TagChip'
import Confetti from '@/components/Confetti'
import WeekActivity from '@/components/WeekActivity'
import DataControls from '@/components/DataControls'
import TransferPrompt from '@/components/TransferPrompt'
import { collectExtras } from '@/lib/backup'
import { lastBackupStore, requestPersistentStorage } from '@/lib/lastbackup'
import DayNote from '@/components/DayNote'
import DayFocus from '@/components/DayFocus'
import DayTarget from '@/components/DayTarget'
import { loadDayTarget } from '@/lib/daytarget'
import NoteText from '@/components/NoteText'
import CommandPalette, { type Command, type TaskResult, openCommandPalette } from '@/components/CommandPalette'
import ShortcutsHelp, { openShortcutsHelp } from '@/components/ShortcutsHelp'
import FocusTimer from '@/components/FocusTimer'
import { useFloatingWindow, MovablePortal } from '@/components/FloatingWindow'
import DayTimeline from '@/components/DayTimeline'
import ComingDue, { type DueItem } from '@/components/ComingDue'
import TagBar from '@/components/TagBar'
import QuickAddTips from '@/components/QuickAddTips'
import DayComplete from '@/components/DayComplete'
import DaySpread from '@/components/DaySpread'
import QuickLists, { openQuickLists } from '@/components/QuickLists'
import { useLists } from '@/lib/lists'
import { readPastedLines } from '@/lib/paste'
import SelectableRow from '@/components/SelectableRow'
import SelectionBar from '@/components/SelectionBar'
import CarryoverSort, { type SortAction } from '@/components/CarryoverSort'
import CalendarImport from '@/components/CalendarImport'
import type { CalendarEvent } from '@/lib/ics'

const emptySubscribe = () => () => {}

// How long a deleted task can be taken back before the deletion is final.
const UNDO_WINDOW_MS = 8000

// Fold a shared payload (title / text / url, as sent by the Web Share Target or
// any link that opens the app with those query params) into a single draft line
// for the add box. The pieces often overlap — a shared page hands both a title
// and its url, a note hands only text — so each part is kept only when it adds
// something the others don't: a title, then text that isn't just the title, then
// a url not already sitting in the text. Newlines collapse to spaces so a shared
// blob stays one task (the add box would split lines into separate ones), and
// the result is trimmed. Returns '' when there's nothing worth capturing, so the
// caller can tell a real share from a bare visit.
export function composeSharedTask(params: URLSearchParams): string {
  const title = (params.get('title') ?? '').trim()
  const text = (params.get('text') ?? '').trim()
  const url = (params.get('url') ?? '').trim()
  const parts: string[] = []
  if (title) parts.push(title)
  if (text && text !== title) parts.push(text)
  if (url && !parts.some(p => p.includes(url))) parts.push(url)
  return parts.join(' ').replace(/\s+/g, ' ').trim()
}

// A short label for a routine's cadence, used as its context in task search.
// Mirrors the wording the repeat menu and task row already use.
function repeatContext(task: Task): string {
  if (task.repeat === 'daily') return 'Every day'
  if (task.repeat === 'weekdays') return 'Weekdays'
  if (task.repeat === 'weekly') return 'Weekly'
  if (task.repeat === 'monthly') return monthlyLabel(task)
  if (task.repeat === 'yearly') return 'Yearly'
  if (task.repeat === 'interval') return formatInterval(task.repeatEvery ?? 2, task.createdDate)
  if (task.repeat === 'perWeek') return formatTimesPerWeek(task.repeatEvery ?? 3)
  if (task.repeat === 'after') return formatAfterDone(task.repeatEvery ?? 7)
  if (task.repeat === 'days') return formatRepeatDays(task.repeatDays ?? [])
  return 'Today'
}

// Heroicons calendar (a due day), circular-arrows (a recurrence), and bookmark
// (a Someday capture, with no day of its own), sized for the quick-add preview.
function ScheduleIcon({ kind, className }: { kind: 'date' | 'repeat' | 'someday' | 'waiting'; className?: string }) {
  if (kind === 'waiting') return <HourglassIcon className={className} />
  if (kind === 'repeat') {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992V4.356M2.985 19.644v-4.992h4.992m-4.681-2.72a7.5 7.5 0 0112.548-3.364l3.18 3.182m0 0V9.349m0 2.401a7.5 7.5 0 01-12.548 3.364l-3.18-3.182" />
      </svg>
    )
  }
  if (kind === 'someday') {
    return (
      <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
      </svg>
    )
  }
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  )
}

// Heroicons-style hourglass: a task waiting on someone else.
function HourglassIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3h10.5M6.75 21h10.5M7.5 3v2.4a4.5 4.5 0 001.6 3.44L12 11.25l2.9-2.41a4.5 4.5 0 001.6-3.44V3M7.5 21v-2.4a4.5 4.5 0 011.6-3.44L12 12.75l2.9 2.41a4.5 4.5 0 011.6 3.44V21" />
    </svg>
  )
}

// True only after hydration, so localStorage-backed UI never mismatches server HTML.
function useHydrated(): boolean {
  return useSyncExternalStore(emptySubscribe, () => true, () => false)
}

// The current minute of the day, kept live so the agenda's "now" line tracks the
// real clock. Ticks on each minute boundary (not a fixed interval, so it stays
// aligned) and refreshes whenever the tab is shown again after being hidden.
function useCurrentMin(): number {
  const [min, setMin] = useState(() => (typeof window === 'undefined' ? 0 : currentMin()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      setMin(currentMin())
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000))
    const onVisible = () => { if (!document.hidden) setMin(currentMin()) }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  return min
}

// Heroicons "bell" (reminders on) and "bell-slash" (reminders off), sized for
// the small header toggle.
function BellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
    </svg>
  )
}
function BellSlashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.143 17.082a24.248 24.248 0 003.844.148m-3.844-.148a23.856 23.856 0 01-5.455-1.31 8.964 8.964 0 002.3-5.542m3.155 6.852a3 3 0 005.667 1.97m1.965-2.277L21 21m-4.225-4.225a23.81 23.81 0 003.536-1.003 8.967 8.967 0 01-2.312-6.022V9a6 6 0 00-9.75-4.685M4.5 4.5l3.75 3.75M8.25 9v.75" />
    </svg>
  )
}

// Small inline icons for the command palette entries and its opener. Heroicons
// (outline), sized to sit on a menu row.
function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  )
}
function TargetIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
function SunIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="12" r="4" />
      <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" />
    </svg>
  )
}
function MonitorIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path strokeLinecap="round" d="M8 20h8m-4-4v4" />
    </svg>
  )
}
function MoonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  )
}
function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  )
}
function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  )
}

function HistoryIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l2.5 2.5M3.5 12a8.5 8.5 0 1 0 2.4-5.92M3.5 4.5V9H8" />
    </svg>
  )
}
// Heroicons "chart-bar" — the weekly review, a look back at the week's shape.
function ChartBarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
    </svg>
  )
}
function SparkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
    </svg>
  )
}
// Heroicons "fire" (solid) — the daily consistency streak. The warm, filled
// form matches the streak flame the day-complete recap already uses.
function FlameIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12.963 2.286a.75.75 0 00-1.071-.136 9.742 9.742 0 00-3.539 6.176 7.547 7.547 0 01-1.705-1.715.75.75 0 00-1.152-.082A9 9 0 1015.68 4.534a7.46 7.46 0 01-2.717-2.248zM15.75 14.25a3.75 3.75 0 11-7.313-1.172c.628.465 1.35.81 2.133 1a5.99 5.99 0 011.925-3.545 3.75 3.75 0 013.255 3.717z" />
    </svg>
  )
}
// Heroicons queue-list, for sorting out carried-over tasks one at a time.
function SortOutIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 0 1 0 3.75H5.625a1.875 1.875 0 0 1 0-3.75Z" />
    </svg>
  )
}

function DownToTodayIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v11m0 0 4-4m-4 4-4-4M5 20h14" />
    </svg>
  )
}

// From 3 PM the day's leftovers are worth offering to move on, so the inline
// "Move N to tomorrow" link shows under the list. Earlier than that it would
// invite punting a day that has barely started; the action stays in the
// "More for today" menu and the command palette at any hour.
const WRAP_UP_FROM_MIN = 15 * 60
// Where "Fit into free time" stops placing tasks when no wrap-up time is set.
const FIT_DEFAULT_END_MIN = 22 * 60

// A forward arrow — the mirror of DownToTodayIcon (down = into today, right =
// on to tomorrow). Names the "move the day's leftovers to tomorrow" action.
function ToTomorrowIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6l6 6-6 6M19.5 12H4.5" />
    </svg>
  )
}
// Heroicons "forward" — shifts the rest of a late day's timed plan later.
function ShiftLaterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8.689c0-.864.933-1.406 1.683-.977l7.108 4.061a1.125 1.125 0 010 1.954l-7.108 4.061A1.125 1.125 0 013 16.811V8.69zM12.75 8.689c0-.864.933-1.406 1.683-.977l7.108 4.061a1.125 1.125 0 010 1.954l-7.108 4.061a1.125 1.125 0 01-1.683-.977V8.69z" />
    </svg>
  )
}
// Heroicons "queue-list" — slots untimed tasks into the day's free time.
function FitDayIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
    </svg>
  )
}
// Heroicons "question-mark-circle" — opens the keyboard shortcuts reference.
function ShortcutsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
    </svg>
  )
}
// Heroicons "calendar-days" — opens the week-ahead planning view.
function CalendarDaysIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z" />
    </svg>
  )
}
// A calendar with an arrow coming in — "add events from a calendar file" (the
// .ics import). The same frame as CalendarPlusIcon, with a down arrow inside.
function CalendarInIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 8.25h18M4.5 5.25h15A1.5 1.5 0 0121 6.75v12A1.5 1.5 0 0119.5 20.25h-15A1.5 1.5 0 013 18.75v-12A1.5 1.5 0 014.5 5.25z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 11.25v5.25m0 0-2.25-2.25M12 16.5l2.25-2.25" />
    </svg>
  )
}
// A calendar with a plus — "add today's schedule to your calendar" (the .ics
// export). Heroicons "calendar" frame with a small plus inside.
function CalendarPlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 8.25h18M4.5 5.25h15A1.5 1.5 0 0121 6.75v12A1.5 1.5 0 0119.5 20.25h-15A1.5 1.5 0 013 18.75v-12A1.5 1.5 0 014.5 5.25z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 12v4.5M9.75 14.25h4.5" />
    </svg>
  )
}
// A calendar frame with a single highlighted cell — the month-ahead grid view.
function CalendarMonthIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 8.25h18M4.5 5.25h15a1.5 1.5 0 011.5 1.5v12a1.5 1.5 0 01-1.5 1.5h-15a1.5 1.5 0 01-1.5-1.5v-12a1.5 1.5 0 011.5-1.5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 12h2.25v2.25H7.5z" />
    </svg>
  )
}
// Heroicons "command-line" — the palette opener.
function CommandIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z" />
    </svg>
  )
}
// Heroicons "chat-bubble-left-right" — copy a standup update.
function ChatBubblesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
    </svg>
  )
}
// Heroicons "clipboard-document" — copy today's plan as text.
function ClipboardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
  )
}

// Heroicons "queue-list" — a saved quick list, a set of tasks added in one tap.
function ListsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.008v.008H3.75V6.75Zm0 5.25h.008v.008H3.75V12Zm0 5.25h.008v.008H3.75v-.008Z" />
    </svg>
  )
}

// Heroicons "printer" — print today's plan as a clean paper sheet.
// Heroicons "check-circle" in outline, for picking out several tasks at once.
function SelectIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
}
function PrinterIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0110.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0l.229 2.523a1.125 1.125 0 01-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0021 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 00-1.913-.247M6.34 18H5.25A2.25 2.25 0 013 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 011.913-.247m10.5 0a48.536 48.536 0 00-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5z" />
    </svg>
  )
}

// Reminders turn today's agenda from something you read into something that
// nudges you: when a timed task's moment arrives, a browser notification fires
// so you don't have to keep an eye on the clock. It's opt-in (a bell in the
// header), remembered across visits, and honest about its one limit — the tab
// has to be open for a notification to fire, since everything here stays on your
// device with nothing sent anywhere.
const REMINDERS_KEY = 'bed-reminders'
// How many minutes before a task's time its reminder fires. 0 means "at the
// time" — a bare nudge as the moment arrives; a positive lead gives a head start
// to wrap up what you're doing or get ready. Stored as its own preference, so
// nothing about how tasks are saved changes.
const REMINDER_LEAD_KEY = 'bed-reminder-lead'
const LEAD_OPTIONS = [0, 5, 10, 15] as const

type ReminderTask = { id: string; timeMin: number; text: string }
type Reminders = {
  supported: boolean
  enabled: boolean
  blocked: boolean
  toggle: () => void
  leadMin: number
  setLead: (min: number) => void
}

// How long "Remind me later" on a notification waits before nudging again.
const REMIND_AGAIN_MIN = 10

type ReminderActions = {
  onDone: (id: string) => void
  onOpen: (id: string) => void
}

function useReminders(timedTasks: ReminderTask[], actions: ReminderActions): Reminders {
  // These read the browser directly at init. That's hydration-safe here because
  // the toggle only ever renders after mount (Planner shows a spinner until
  // then), so there's no server HTML for it to mismatch.
  const [supported] = useState(() => typeof window !== 'undefined' && 'Notification' in window)
  const [pref, setPref] = useState(() => {
    try { return typeof window !== 'undefined' && localStorage.getItem(REMINDERS_KEY) === 'on' } catch { return false }
  })
  // The chosen head start, clamped to the offered set so a stray stored value
  // can't wander off it.
  const [leadMin, setLeadMin] = useState<number>(() => {
    try {
      const raw = typeof window !== 'undefined' ? Number(localStorage.getItem(REMINDER_LEAD_KEY)) : 0
      return (LEAD_OPTIONS as readonly number[]).includes(raw) ? raw : 0
    } catch { return 0 }
  })
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  )
  // Which (day, task, time) reminders have already fired, so a re-schedule (the
  // list changed, the tab woke, a new day began) never double-notifies.
  const firedRef = useRef<Set<string>>(new Set())
  // Latest tasks read inside the timer effect without making it a dependency —
  // the signature below is what decides when to reschedule. Kept current in its
  // own effect (declared before the scheduler, so it runs first).
  const tasksRef = useRef(timedTasks)
  const actionsRef = useRef(actions)
  useEffect(() => { tasksRef.current = timedTasks; actionsRef.current = actions })
  // "Remind me later" timers, kept apart from the scheduled ones so a
  // reschedule never cancels a nudge the user explicitly asked for.
  const againTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  // Show one reminder. Through the service worker when there is one: that is
  // the only way notifications work on Android (the plain constructor throws
  // there), and the only way to offer Done / Remind me later buttons. Falls
  // back to a plain notification (development, or no worker yet), where a
  // click still brings the planner forward.
  const notify = useCallback((t: ReminderTask, body: string, tag: string) => {
    const title = stripTags(t.text) || t.text
    const plain = () => {
      try {
        const n = new Notification(title, { body, tag, icon: '/icon-192.png' })
        n.onclick = () => { window.focus(); actionsRef.current.onOpen(t.id); n.close() }
      } catch {}
    }
    const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null
    if (!sw) return plain()
    sw.getRegistration()
      .then(reg => {
        if (!reg) return plain()
        const options = {
          body,
          tag,
          icon: '/icon-192.png',
          data: { taskId: t.id },
          actions: [
            { action: 'done', title: 'Done' },
            { action: 'later', title: `Remind me in ${REMIND_AGAIN_MIN} min` },
          ],
        }
        return reg.showNotification(title, options as NotificationOptions)
      })
      .catch(plain)
  }, [])

  // Snooze a reminder (not the task): nudge again in a few minutes, unless the
  // task has been finished, removed, or rescheduled off today by then.
  const remindAgain = useCallback((id: string) => {
    const timer = setTimeout(() => {
      againTimers.current.delete(timer)
      const t = tasksRef.current.find(x => x.id === id)
      if (!t) return
      notify(t, `Reminder, scheduled for ${formatTime(t.timeMin, isHour12())}.`, `again:${t.id}:${Date.now()}`)
    }, REMIND_AGAIN_MIN * 60_000)
    againTimers.current.add(timer)
  }, [notify])

  useEffect(() => {
    const timers = againTimers.current
    return () => timers.forEach(clearTimeout)
  }, [])

  // Notification buttons and clicks arrive from the service worker (sw.js).
  // Done only checks off a task that is still to do here; onDone itself never
  // un-checks, so a duplicate message can't toggle it back.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    const onMessage = (e: MessageEvent) => {
      const msg = e.data
      if (!msg || msg.type !== 'bed-reminder' || typeof msg.taskId !== 'string') return
      const active = tasksRef.current.some(t => t.id === msg.taskId)
      if (msg.action === 'done') {
        if (active) actionsRef.current.onDone(msg.taskId)
      } else if (msg.action === 'later') {
        if (active) remindAgain(msg.taskId)
      } else {
        actionsRef.current.onOpen(msg.taskId)
      }
    }
    sw.addEventListener('message', onMessage)
    return () => sw.removeEventListener('message', onMessage)
  }, [remindAgain])

  const enabled = supported && pref && permission === 'granted'
  const blocked = supported && pref && permission === 'denied'

  const toggle = useCallback(() => {
    if (!supported) return
    const next = !pref
    setPref(next)
    try { localStorage.setItem(REMINDERS_KEY, next ? 'on' : 'off') } catch {}
    // Turning on for the first time asks the browser; a later toggle just flips
    // the preference (permission, once decided, can't be re-requested here).
    if (next && Notification.permission === 'default') {
      Notification.requestPermission().then(setPermission)
    } else if (next) {
      setPermission(Notification.permission)
    }
  }, [supported, pref])

  const setLead = useCallback((min: number) => {
    setLeadMin(min)
    try { localStorage.setItem(REMINDER_LEAD_KEY, String(min)) } catch {}
  }, [])

  // A signature of what to remind about — id, time, and text — plus the day and
  // the chosen lead, so the timers reschedule exactly when the set of upcoming
  // reminders (or how early they fire) changes — a task edited, completed, or
  // rescheduled; the lead adjusted; midnight turning routines over — and not on
  // every minute tick.
  const today = todayStr()
  const signature = today + '#' + leadMin + '#' + timedTasks.map(t => `${t.id}:${t.timeMin}:${t.text}`).join('|')

  useEffect(() => {
    if (!enabled) return
    const now = Date.now()
    const d = new Date()
    const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
    const timers: ReturnType<typeof setTimeout>[] = []
    for (const t of tasksRef.current) {
      // The lead is part of the key, so changing how early reminders fire
      // reschedules cleanly rather than counting an old fire against the new one.
      const key = `${today}:${t.id}:${t.timeMin}:${leadMin}`
      if (firedRef.current.has(key)) continue
      // Fire the lead ahead of the task's time (or at it, when the lead is 0).
      const delay = midnight + (t.timeMin - leadMin) * 60_000 - now
      if (delay <= 0) continue // its moment (or lead) already passed — nothing to fire
      timers.push(
        setTimeout(() => {
          firedRef.current.add(key)
          const h12 = isHour12()
          notify(
            t,
            leadMin > 0
              ? `Starts in ${leadMin} min, at ${formatTime(t.timeMin, h12)}.`
              : `It’s ${formatTime(t.timeMin, h12)} — time to start.`,
            key // collapse duplicates at the OS level too
          )
        }, delay)
      )
    }
    return () => timers.forEach(clearTimeout)
  }, [enabled, signature, today, leadMin, notify])

  return { supported, enabled, blocked, toggle, leadMin, setLead }
}

// A task's steps, shown inside Focus mode so a multi-step task can be worked
// through without leaving focus. Read-and-check only — each step toggles in
// place (adding, renaming, and removing still live in the main list) — laid out
// as a calm, centered block that suits the single-task view. It reads and writes
// the same subtasks as the task row, so completion stays in sync between them.
// Heroicons "arrow-top-right-on-square" — open the focus card in its own window.
function PopOutIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
    </svg>
  )
}

function FocusSteps({ subtasks, onChange }: { subtasks: Subtask[]; onChange: (next: Subtask[]) => void }) {
  const done = subtasks.filter(s => s.done).length
  return (
    <div className="mt-6 border-t border-zinc-100 dark:border-zinc-800 pt-4">
      <p className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-medium tabular-nums text-zinc-400">
        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.008v.008H3.75V6.75zm0 5.25h.008v.008H3.75V12zm0 5.25h.008v.008H3.75v-.008z" />
        </svg>
        {done} of {subtasks.length} steps
      </p>
      <ul className="mx-auto max-w-xs space-y-0.5 text-left">
        {subtasks.map(s => (
          <li key={s.id}>
            <button
              onClick={() => onChange(subtasks.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)))}
              aria-label={s.done ? `Mark “${s.text}” not done` : `Mark “${s.text}” done`}
              className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
            >
              <span
                className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-colors ${
                  s.done
                    ? 'border-transparent bg-emerald-500 text-white'
                    : 'border-zinc-300 dark:border-zinc-600 group-hover:border-zinc-400 dark:group-hover:border-zinc-500'
                }`}
              >
                {s.done && (
                  <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </span>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  s.done ? 'text-zinc-400 line-through dark:text-zinc-600' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {s.text}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// The live "now" marker that sits in the agenda at the current time — a small
// pulsing dot, the clock, and a hairline. It quietly answers "where am I in my
// day?" by separating what's already passed from what's still ahead.
// When the next timed task is a while off, the line also offers the untimed
// tasks whose estimate fits in the free time before it — tapping one opens
// Focus on that task.
type FreeSlot = { untilMin: number; fits: Task[]; onPick: (id: string) => void }
function NowLine({ min, free }: { min: number; free?: FreeSlot }) {
  const hour12 = useHour12()
  const line = (
    <div className="flex items-center gap-2 py-0.5 pl-1.5 pr-1" aria-label={`Now, ${formatTime(min, hour12)}`}>
      <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
      </span>
      <span className="flex-shrink-0 text-[10px] font-semibold uppercase tracking-wide tabular-nums text-emerald-600 dark:text-emerald-400">
        {formatTime(min, hour12)}
      </span>
      <span className="h-px flex-1 rounded-full bg-gradient-to-r from-emerald-500/30 to-transparent" />
    </div>
  )
  if (!free || free.fits.length === 0) return line
  const untilLabel = formatTime(free.untilMin, hour12)
  return (
    <div>
      {line}
      <div className="flex flex-wrap items-center gap-1.5 pb-1 pl-5 pr-1 pt-1">
        <span className="mr-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
            {formatDuration(free.untilMin - min)}
          </span>{' '}
          free until {untilLabel} · fits:
        </span>
        {free.fits.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => free.onPick(t.id)}
            title={`Focus on this until ${untilLabel}`}
            aria-label={`Focus on ${stripTags(t.text)}, ${formatDuration(t.estimateMin!)}`}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-zinc-200 bg-white py-1 pl-2 pr-2.5 text-xs text-zinc-700 transition-colors hover:border-emerald-500/50 hover:text-zinc-900 active:scale-[0.97] dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-emerald-500/40 dark:hover:text-zinc-100"
          >
            <TargetIcon className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="min-w-0 max-w-[13rem] truncate">{stripTags(t.text)}</span>
            <span className="flex-shrink-0 tabular-nums text-zinc-400 dark:text-zinc-500">{formatDuration(t.estimateMin!)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Planner() {
  const mounted = useHydrated()
  const nowMin = useCurrentMin()
  const hour12 = useHour12()
  const weekStart = useWeekStart()
  const [tasks, setTasks] = useState<Task[]>(() =>
    typeof window === 'undefined' ? [] : loadPlanner().tasks
  )
  // The day's focus record — seconds of focused time per task, per day, kept
  // apart from task data under its own key (like the day note). Written by the
  // Focus timer as it runs; read here to show a task its time spent and the day
  // its total, against the estimates it was planned with.
  const [focusLog, setFocusLog] = useState<FocusLog>(() =>
    typeof window === 'undefined' ? {} : loadFocusLog()
  )
  // Bumped when a backup restores notes, to remount the views that read them.
  // Each use prefixes it, since sibling keys must stay unique.
  const [restoreKey, setRestoreKey] = useState(0)
  const logFocus = useCallback((taskId: string, deltaSec: number) => {
    setFocusLog(prev => addFocusSeconds(prev, taskId, deltaSec))
  }, [])
  // Seeded from anything shared into the app on this load — the Web Share
  // Target, or any link that opens it with title/text/url params (see
  // composeSharedTask). A plain visit has none, so this is just ''. Read at init
  // so the box is already filled when it first renders (the mount effect below
  // only cleans the URL and focuses); guarded for the server, where there's no
  // window and this is '' anyway.
  const [newText, setNewText] = useState<string>(() => {
    if (typeof window === 'undefined') return ''
    // A live share (from the PWA share target or a title/text/url link) is the
    // intent for this load, so it wins; otherwise restore whatever unsent draft
    // was left in the box, so a reload or a page trip doesn't lose it.
    const shared = composeSharedTask(new URLSearchParams(window.location.search))
    return shared || loadDraft()?.text || ''
  })
  const [addFor, setAddFor] = useState<'today' | 'tomorrow' | 'someday'>(() => {
    if (typeof window === 'undefined') return 'today'
    // A shared capture is always a fresh today task; only a restored draft
    // brings back the Today/Tomorrow/Someday it was being written for.
    if (composeSharedTask(new URLSearchParams(window.location.search))) return 'today'
    return loadDraft()?.for ?? 'today'
  })
  // A start time picked from an open slot on the timeline. When set, the next
  // task added (without its own time) lands at this minute of today; a chip by
  // the add box shows it and clears it. Held to today, since it comes from
  // today's shape.
  const [presetTime, setPresetTime] = useState<number | null>(null)
  // Whether the add box is focused — gates the "reuse a tag" suggestions so they
  // appear only while you're composing, keeping the resting UI clean.
  const [addFocused, setAddFocused] = useState(false)
  // The add box's row, and whether it's scrolled out of view. On a long day
  // (and on a phone, where there's no "n" key) the add box can sit several
  // screens down, so a floating Add button appears while it's off-screen and
  // brings it back with the cursor in it. Hidden while any text field has the
  // keyboard, so it never floats over typing.
  const [addRowEl, setAddRowEl] = useState<HTMLDivElement | null>(null)
  const [addOffscreen, setAddOffscreen] = useState(false)
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    if (!addRowEl) return
    const io = new IntersectionObserver(([entry]) => setAddOffscreen(!entry.isIntersecting))
    io.observe(addRowEl)
    return () => io.disconnect()
  }, [addRowEl])
  // Whether the floating Add is tucked away because the page is being scrolled
  // down. It sits over the right edge of the rows, where each one keeps its
  // menu and delete buttons, so on a phone it would cover them on whichever
  // row is passing beneath it. Scrolling down (reading on through the list)
  // tucks it away; any scroll back up, or reaching the top, brings it back.
  const [scrollTucked, setScrollTucked] = useState(false)
  useEffect(() => {
    let lastY = window.scrollY
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        // Clamped to the page, so a phone's rubber-band bounce past the bottom
        // edge doesn't read as a scroll back up.
        const max = document.documentElement.scrollHeight - window.innerHeight
        const y = Math.min(Math.max(window.scrollY, 0), Math.max(max, 0))
        const dy = y - lastY
        // A small dead zone, so the bounce at a page edge or a finger's jitter
        // doesn't flicker it.
        if (Math.abs(dy) < 6) return
        setScrollTucked(dy > 0 && y > 0)
        lastY = y
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select') || el.isContentEditable)
    const onIn = (e: FocusEvent) => setTyping(isField(e.target))
    const onOut = (e: FocusEvent) => setTyping(isField(e.relatedTarget))
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  // The highlighted row in the task-suggestion list (−1 = none), and whether the
  // list has been dismissed (Escape or an accepted pick) for the current draft.
  // Both reset as soon as the text changes again, so the list follows what you
  // type. See the suggestions computed below the render body.
  const [suggestIndex, setSuggestIndex] = useState(-1)
  const [suggestDismissed, setSuggestDismissed] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  // When set, focus mode leads with this task instead of the queue's top — the
  // one you chose to work on now ("Focus on this"). The header and command-menu
  // entry points clear it so they still start at the top; a stale id while out
  // of focus is harmless, since it only reorders the queue (never its length).
  const [focusStartId, setFocusStartId] = useState<string | null>(null)
  // Whether today's finished tasks are shown or folded into a "Completed"
  // summary. They still sink below what's left, exactly as before; this only
  // lets a busy day tuck them away so the remaining work stays front and
  // center. The choice is remembered, and the default is to show them — so
  // nothing changes for anyone who never collapses it.
  const [showCompleted, setShowCompleted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    try { return localStorage.getItem('bed-completed') !== 'hidden' } catch { return true }
  })
  // The task the keyboard is pointing at in today's list, by id (null = none).
  // Tracked by id, not index, so it survives reordering when a task is checked
  // off or dragged. Cleared when the task leaves today's list (see below).
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)
  // The tag the list is currently sliced to (null = no filter). A view lens
  // only: it changes what's shown, never the day itself — the tab count,
  // reminders, and the all-done celebration all keep reading the whole day.
  const [activeTag, setActiveTag] = useState<string | null>(null)
  // Read by the global key handler (Esc clears the filter) without re-binding it.
  const activeTagRef = useRef<string | null>(activeTag)
  // The task most recently jumped to from search, flashed briefly then cleared.
  const [revealId, setRevealId] = useState<string | null>(null)
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Recently deleted tasks, each with the list position it came from, kept
  // just long enough to be taken back. Newest last; undo restores from the end.
  const [deleted, setDeleted] = useState<{ task: Task; index: number }[]>([])
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Transient feedback after copying today's plan to the clipboard — a brief
  // toast so the action (from the header or the command palette, which closes
  // on run) is confirmed. Null when idle.
  // What was just copied (the plan or a standup update) and whether it worked.
  const [copied, setCopied] = useState<{ what: 'plan' | 'standup'; ok: boolean } | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // A brief note that a quick list's tasks landed on today, so adding a whole
  // list gets the same acknowledgement a single add's appearing row does.
  const [listAdded, setListAdded] = useState<number | null>(null)
  const listAddedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The task just swiped to tomorrow, with the day (and Someday flag) it came
  // from, held for the undo window so a stray swipe is one tap from undone.
  // The last move that can still be taken back: a swiped task, or a whole batch
  // from "Move N to tomorrow" / "Bring all to today". Each item remembers the day
  // (and Someday flag) it came from, so undo restores exactly that.
  const [moved, setMoved] = useState<{
    items: { id: string; from: string; someday?: boolean; fromTime?: number; fromEstimate?: number }[]
    to: 'today' | 'tomorrow'
    text?: string // the task's title, when a single task moved
    toTime?: number // set when a task was moved to a new time on the same day
    // Set when a task's length was changed on the timeline: the new length, so
    // the toast can show the range and undo puts the old one (fromEstimate) back.
    toEstimate?: number
  } | null>(null)
  const movedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // A title edit that also set a schedule ("Call dentist 3pm tomorrow"): the
  // task as it was before, and a plain note of what changed, held for the undo
  // window so a phrase read by surprise is one tap from undone.
  const [edited, setEdited] = useState<{ before: Task; text: string; summary: string } | null>(null)
  const editedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Selection mode: tapping a row picks it instead of acting on it, and a bar
  // at the bottom applies one action to every picked task at once. `picked`
  // holds ids; only the ones still on screen are acted on (see pickedTasks).
  const [selecting, setSelecting] = useState(false)
  // The carried-over tasks being sorted out one at a time (ids, in the order
  // shown), or null when that dialog is closed.
  const [sortIds, setSortIds] = useState<string[] | null>(null)
  // A calendar file (.ics) picked or dropped onto the page, shown for review
  // before any of its events are added.
  const [calFile, setCalFile] = useState<{ name: string; text: string } | null>(null)
  const calInputRef = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  // The last bulk action, held for the undo window: each affected task as it
  // was (and where it sat, so a deleted one goes back in place), plus a plain
  // note of what happened for the toast.
  const [bulk, setBulk] = useState<{ before: { task: Task; index: number }[]; summary: string } | null>(null)
  const bulkTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevAllDone = useRef(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Latest values read by the global key handler without re-binding it every
  // render: the navigable list (today's tasks, in order), the current
  // selection, and the toggle/delete actions. Assigned in the render body once
  // each is computed below.
  const navRef = useRef<Task[]>([])
  const selectingRef = useRef(false)
  const selectAllRef = useRef<() => void>(() => {})
  const selectedRef = useRef<string | null>(null)
  const actionsRef = useRef<{
    toggle: (id: string) => void
    del: (id: string) => void
    reorder: (id: string, dir: 1 | -1) => void
  }>({
    toggle: () => {},
    del: () => {},
    reorder: () => {},
  })
  const router = useRouter()
  // The live theme preference, so the palette can flag the active one and set
  // the others. Shared with the header settings menu via the same store.
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.get, () => 'system' as Theme)
  // The saved per-tag colors, read once here so every chip the planner draws can
  // resolve its tint without a hook of its own; empty until just after hydration.
  const tagColors = useTagColors()
  // Saved quick lists, read here so the command menu can offer each one directly
  // ("Add … to today"); empty until just after hydration, like the other stores.
  const lists = useLists()

  const armUndoTimer = useCallback(() => {
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setDeleted([]), UNDO_WINDOW_MS)
  }, [])

  // Put the most recently deleted task back exactly where it was — same list
  // position, notes, schedule, and completion history intact. Returns whether
  // there was anything to undo, so the key handler knows to swallow the press.
  const undoDelete = useCallback((): boolean => {
    const last = deleted[deleted.length - 1]
    if (!last) return false
    setTasks(prev => {
      if (prev.some(t => t.id === last.task.id)) return prev
      const next = [...prev]
      next.splice(Math.min(last.index, next.length), 0, last.task)
      return next
    })
    const rest = deleted.slice(0, -1)
    setDeleted(rest)
    // More to take back: give them a fresh window. Otherwise stop the clock.
    if (rest.length > 0) armUndoTimer()
    else if (undoTimer.current) clearTimeout(undoTimer.current)
    return true
  }, [deleted, armUndoTimer])

  // Put every task from the last move back on the day it came from. Returns
  // whether there was anything to undo, for the Cmd/Ctrl+Z handler.
  const undoMove = useCallback((): boolean => {
    if (!moved) return false
    const from = new Map(moved.items.map(m => [m.id, m]))
    setTasks(prev => prev.map(t => {
      const m = from.get(t.id)
      if (!m) return t
      if (moved.toEstimate != null) return { ...t, estimateMin: m.fromEstimate }
      return moved.toTime != null
        ? { ...t, timeMin: m.fromTime }
        : { ...t, createdDate: m.from, someday: m.someday }
    }))
    setMoved(null)
    if (movedTimer.current) clearTimeout(movedTimer.current)
    return true
  }, [moved])

  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current) }, [])
  useEffect(() => () => { if (movedTimer.current) clearTimeout(movedTimer.current) }, [])

  // Put a task back exactly as it was before a title edit that set a schedule.
  const undoEdit = useCallback((): boolean => {
    if (!edited) return false
    setTasks(prev => prev.map(t => (t.id === edited.before.id ? edited.before : t)))
    setEdited(null)
    if (editedTimer.current) clearTimeout(editedTimer.current)
    return true
  }, [edited])
  useEffect(() => () => { if (editedTimer.current) clearTimeout(editedTimer.current) }, [])

  // Put every task from the last bulk action back exactly as it was: changed
  // ones are restored in place, deleted ones are re-inserted where they sat.
  const undoBulk = useCallback((): boolean => {
    if (!bulk) return false
    setTasks(prev => {
      const byId = new Map(bulk.before.map(b => [b.task.id, b.task]))
      const next = prev.map(t => byId.get(t.id) ?? t)
      const present = new Set(next.map(t => t.id))
      for (const b of [...bulk.before].sort((a, c) => a.index - c.index)) {
        if (!present.has(b.task.id)) next.splice(Math.min(b.index, next.length), 0, b.task)
      }
      return next
    })
    setBulk(null)
    if (bulkTimer.current) clearTimeout(bulkTimer.current)
    return true
  }, [bulk])
  useEffect(() => () => { if (bulkTimer.current) clearTimeout(bulkTimer.current) }, [])

  // Jump to a task found in search: leave focus mode (so the full list is on
  // screen), scroll the row into view, and flash it so the eye lands on it.
  // The flash lifts on its own after a moment. A short delay lets the list
  // paint before we scroll, in case focus mode was just dismissed.
  const revealTask = useCallback((id: string) => {
    setFocusMode(false)
    setSelectedId(null)
    // A revealed task might be hidden by the current view — folded away, or
    // filtered out by a tag. Clear both so the flash always lands on a real row.
    setShowCompleted(true)
    setActiveTag(null)
    setRevealId(id)
    setTimeout(() => {
      document.getElementById(`task-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 60)
    if (revealTimer.current) clearTimeout(revealTimer.current)
    revealTimer.current = setTimeout(() => setRevealId(null), 1800)
  }, [])

  // Plan into an open slot tapped on the timeline: remember the start time, make
  // sure we're adding to today, and bring the add box into view with the cursor
  // in it, so the tap flows straight into typing the task.
  const planAt = useCallback((timeMin: number) => {
    setPresetTime(timeMin)
    setAddFor('today')
    setFocusMode(false)
    setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 60)
  }, [])

  useEffect(() => () => { if (revealTimer.current) clearTimeout(revealTimer.current) }, [])
  useEffect(() => () => { if (copiedTimer.current) clearTimeout(copiedTimer.current) }, [])
  useEffect(() => () => { if (listAddedTimer.current) clearTimeout(listAddedTimer.current) }, [])

  // Content shared into the app — from another app's share sheet (the installed
  // PWA's share target) or any link that opens it with title/text/url params —
  // is seeded into the add box by the newText initializer above, so it's ready
  // to edit or give a schedule phrase before it's committed rather than added
  // outright. Here we strip those params from the URL, so a reload doesn't
  // re-fill the box, and bring the focused box into view. Runs once on mount; a
  // plain visit (no such params) does nothing.
  useEffect(() => {
    if (!composeSharedTask(new URLSearchParams(window.location.search))) return
    window.history.replaceState(null, '', window.location.pathname)
    setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 60)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable) return
      // An open modal (the command menu, the shortcuts panel) owns the keyboard
      // — it handles its own Esc and shouldn't have list keys firing behind it.
      if (document.querySelector('[aria-modal="true"]')) return
      if (e.key === 'Escape' && focusMode) {
        e.preventDefault()
        setFocusMode(false)
        return
      }
      // Cmd/Ctrl+Z takes back the last delete (or, failing that, the last
      // move) while its undo window is open. Inputs are already excluded
      // above, so their native undo still works.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (undoBulk() || undoDelete() || undoEdit() || undoMove()) e.preventDefault()
        return
      }
      // In selection mode, Esc leaves it and Ctrl/Cmd+A picks every visible
      // task; the list's own keys stand down so they can't act behind it.
      if (selectingRef.current) {
        if (e.key === 'Escape') { e.preventDefault(); setSelecting(false); setPicked(new Set()); return }
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); selectAllRef.current(); return }
        return
      }

      // --- Keyboard list navigation over today's tasks ---------------------
      // Move a selection cursor with j/k, then check the selected task off with
      // Space/Enter or remove it with Backspace. j/k start navigating (letters
      // have no default action), and the arrow keys join in only once a task is
      // selected — so arrow-key page scrolling keeps working until you opt in.
      if (!focusMode && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const nav = navRef.current
        const selId = selectedRef.current
        const idx = nav.findIndex(t => t.id === selId)
        const hasSel = idx !== -1
        const move = (dir: 1 | -1) => {
          if (nav.length === 0) return
          const next = hasSel
            ? Math.min(nav.length - 1, Math.max(0, idx + dir))
            : dir === 1 ? 0 : nav.length - 1
          setSelectedId(nav[next].id)
        }
        if (e.key === 'j') { e.preventDefault(); move(1); return }
        if (e.key === 'k') { e.preventDefault(); move(-1); return }
        if (hasSel) {
          if (e.key === 'ArrowDown') { e.preventDefault(); move(1); return }
          if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); return }
          // Shift+J / Shift+K move the selected task itself (the keyboard
          // counterpart to dragging), rather than moving the selection.
          if (e.key === 'J') { e.preventDefault(); actionsRef.current.reorder(selId!, 1); return }
          if (e.key === 'K') { e.preventDefault(); actionsRef.current.reorder(selId!, -1); return }
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            const cur = nav[idx]
            // Checking one off sinks it below the still-to-do tasks; step the
            // selection to the next active task so a run of check-offs flows.
            // (Un-checking keeps the selection on the task as it rises back up.)
            if (!cur.done) {
              const activeCount = nav.filter(t => !t.done).length
              setSelectedId(idx + 1 < activeCount ? nav[idx + 1].id : cur.id)
            }
            actionsRef.current.toggle(cur.id)
            return
          }
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault()
            // Land the selection on a neighbor so a run of deletes flows.
            setSelectedId(nav[idx + 1]?.id ?? nav[idx - 1]?.id ?? null)
            actionsRef.current.del(selId!)
            return
          }
          if (e.key === 'Escape') { e.preventDefault(); setSelectedId(null); return }
        }
      }

      // Esc clears a tag filter once nothing else has claimed it (focus mode and
      // a live selection are handled above, and inputs bail out at the top).
      if (e.key === 'Escape' && activeTagRef.current) {
        e.preventDefault()
        setActiveTag(null)
        return
      }

      if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [focusMode, undoBulk, undoDelete, undoEdit, undoMove])

  useEffect(() => {
    savePlanner({ version: PLANNER_VERSION, tasks })
  }, [tasks])

  useEffect(() => {
    try { localStorage.setItem('bed-completed', showCompleted ? 'shown' : 'hidden') } catch {}
  }, [showCompleted])

  // Grow the add box to fit a multi-line brain dump, then shrink back once it's
  // sent — so it reads as a single-line input until you actually stack lines.
  // `mounted` is a dependency too, so a multi-line draft restored on load is
  // sized on the first render the textarea actually exists (the text itself
  // doesn't change across the hydration flip, so newText alone wouldn't).
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 176)}px`
  }, [newText, mounted])

  // Mirror the add box's unsent contents to storage as they change, so a reload
  // or a trip to another page and back doesn't lose a half-typed task. An add or
  // log empties the box, and saveDraft clears the stored draft when it's blank,
  // so nothing lingers once the task is captured.
  useEffect(() => {
    if (!mounted) return
    saveDraft(newText, addFor)
  }, [newText, addFor, mounted])

  // Build one task from a single line of the add box, honoring both the line's
  // own trailing schedule phrase and the Today/Tomorrow/Someday toggle. The
  // text decides the schedule when it says so ("...tomorrow", "...every day");
  // otherwise the toggle is the default. A recognized recurrence becomes a
  // routine anchored to today. Shared by single and multi-line adds so every
  // line is captured exactly as one typed alone would be.
  // `preset`, when given, is a start time picked from the timeline — it fills a
  // plain today task that named no time of its own. A line that carries its own
  // time, date, or recurrence is honored as typed, so the preset never overrides
  // what the words already say.
  // A count typed on the line ("x8", "8 times") rides on whatever task it builds.
  const buildTask = (line: string, preset?: number): Task => {
    const t = buildTaskBase(line, preset)
    const countTarget = parseQuickAdd(line).countTarget
    return countTarget ? { ...t, countTarget } : t
  }
  const buildTaskBase = (line: string, preset?: number): Task => {
    const parsed = parseQuickAdd(line)
    const { date, repeat, repeatEvery, repeatDays, estimateMin, timeMin, dueDate, priority, someday: saidSomeday } = parsed
    // A routine starts today, or on the weekday it names ("every other Friday").
    // Add-in-context: while the day is filtered to a tag, a task added here joins
    // that context automatically, unless the line already carries it. The tag is
    // appended to the stored text (where tags live), after any schedule phrase
    // parseQuickAdd already read, so it never changes how the line was parsed.
    const text =
      activeTag && !hasTag(parsed.text, activeTag) ? `${parsed.text} #${activeTag}` : parsed.text
    if (repeat) return { ...newTask(text, routineStart(parsed, todayStr())), repeat, repeatEvery, repeatDays, repeatNth: parsed.repeatNth, estimateMin, timeMin, dueDate, priority }
    // "Waiting on Sam for the contract" goes straight to the Waiting section,
    // titled without the lead-in. A day typed on the line wins, as with Someday.
    const waitingText = !date ? readWaiting(text) : null
    if (waitingText) return { ...newTask(waitingText, todayStr()), someday: true, waitingSince: todayStr(), estimateMin, timeMin, dueDate, priority }
    // Someday, either from a typed "someday" (saidSomeday, which already implies
    // no day was read) or the toggle — a real day typed on the line wins over both.
    if (!date && (saidSomeday || addFor === 'someday')) return { ...newTask(text, todayStr()), someday: true, estimateMin, timeMin, dueDate, priority }
    const day = date ?? (addFor === 'tomorrow' ? tomorrowStr() : todayStr())
    const finalTime = timeMin ?? (!date && addFor === 'today' ? preset : undefined)
    return { ...newTask(text, day), estimateMin, timeMin: finalTime, dueDate, priority }
  }

  // A task that already happened, anchored to today as done. A logged item's
  // schedule (tomorrow, someday, a repeat) is dropped; its tags, time, estimate,
  // and "!" are kept, since those still describe what got done.
  const asLogged = (t: Task): Task => {
    const today = todayStr()
    return {
      ...newTask(t.text, today),
      done: true,
      completedDate: today,
      // No completedAt: a logged item already happened at some earlier, unknown
      // moment, so "now" would misstate it — and it must not override a time the
      // line itself named. The look-back reads its planned time, if any, as before.
      timeMin: t.timeMin,
      estimateMin: t.estimateMin,
      priority: t.priority,
    }
  }

  // A line naming several times ("Meds every day at 8am and 8pm") adds one
  // task per time, each built as if that time had been typed alone.
  const expandTimes = <T extends { text: string }>(items: T[]): T[] =>
    items.flatMap(i => splitTimesOfDay(i.text).map(text => ({ ...i, text })))

  const addTask = () => {
    // A brain dump: each non-empty line becomes its own task, so a pasted or
    // Shift+Enter'd list is captured in one go. A single line is the common
    // case and behaves exactly as before. A pasted list's bullets, numbers, and
    // headings are dropped, and a checked item ("- [x]") lands as done today.
    const items = expandTimes(readPastedLines(newText))
    if (items.length === 0) return
    // A slot picked from the timeline applies to a single task — spreading one
    // start time across a pasted list would just stack them at the same minute.
    const preset = items.length === 1 ? presetTime ?? undefined : undefined
    const created = items.map(({ text, done }) => (done ? asLogged(buildTask(text)) : buildTask(text, preset)))
    setTasks(prev => [...prev, ...created])
    setNewText('')
    setPresetTime(null)
  }

  // Log something you already did — capture a task straight into today's
  // finished list. It's for the work that wasn't on the plan but still counts:
  // each line becomes one completed task, so the done count, history, and
  // streaks stay honest without the add-then-check two-step. A logged item has
  // already happened, so any schedule the line named (tomorrow, someday, a
  // repeat) is dropped and it's anchored to today as done; its tags, time,
  // estimate, and "!" are kept, since those still describe what got done.
  const logDone = () => {
    const items = expandTimes(readPastedLines(newText))
    if (items.length === 0) return
    const created = items.map(({ text }) => asLogged(buildTask(text)))
    setTasks(prev => [...prev, ...created])
    setNewText('')
    setPresetTime(null)
  }

  // Drop a saved quick list onto the day. Each line is parsed the same way the
  // add box parses one, so a line's #tag, time, estimate, "!", or an explicit
  // day ("tomorrow", "someday", a date) is honored and a repeat phrase makes a
  // routine. Unlike a typed add, a list lands on today by default and never
  // inherits the current add-target toggle or an active tag filter — a list is
  // its own thing, added the same way whatever the day's slice happens to be, so
  // "Add to today" always means today. A short toast confirms the batch.
  const buildListTask = (line: string): Task => {
    const t = buildListTaskBase(line)
    const countTarget = parseQuickAdd(line).countTarget
    return countTarget ? { ...t, countTarget } : t
  }
  const buildListTaskBase = (line: string): Task => {
    const parsed = parseQuickAdd(line)
    const { text, date, repeat, repeatEvery, repeatDays, estimateMin, timeMin, dueDate, priority, someday: saidSomeday } = parsed
    if (repeat) return { ...newTask(text, routineStart(parsed, todayStr())), repeat, repeatEvery, repeatDays, repeatNth: parsed.repeatNth, estimateMin, timeMin, dueDate, priority }
    if (!date && saidSomeday) return { ...newTask(text, todayStr()), someday: true, estimateMin, timeMin, dueDate, priority }
    return { ...newTask(text, date ?? todayStr()), estimateMin, timeMin, dueDate, priority }
  }
  const applyList = (items: string[]) => {
    const created = items.map(buildListTask)
    if (created.length === 0) return
    setTasks(prev => [...prev, ...created])
    setListAdded(created.length)
    if (listAddedTimer.current) clearTimeout(listAddedTimer.current)
    listAddedTimer.current = setTimeout(() => setListAdded(null), 2600)
  }

  const toggleTask = (id: string) => {
    const today = todayStr()
    const now = currentMin()
    setTasks(prev =>
      prev.map(t => {
        if (t.id !== id) return t
        // A counted task counts one per tap and is checked off on the last.
        const next = tappedToday(t, today, now)
        // Checking off a waiting task closes it out: it leaves the Waiting
        // section and joins today's finished tasks.
        return isWaiting(t) && next.done ? { ...next, someday: undefined, waitingSince: undefined } : next
      })
    )
  }

  // A counted task's row menu: take back one stray tap, or stop counting and
  // leave it an ordinary task.
  const countTask = (id: string, action: 'back' | 'clear') => {
    const today = todayStr()
    setTasks(prev =>
      prev.map(t => {
        if (t.id !== id) return t
        if (action === 'back') return countedBack(t, today)
        return { ...t, countTarget: undefined, count: undefined, countDate: undefined }
      })
    )
  }

  // Take a rest day: mark a routine as skipped today, so it steps out of
  // today's list without breaking its streak. Skipping also clears any stray
  // completion for today, so a task is never both done and skipped. Only a
  // routine is ever skipped (a one-off is moved or deleted instead).
  const skipRoutine = (id: string) => {
    const today = todayStr()
    setTasks(prev =>
      prev.map(t => {
        if (t.id !== id || !t.repeat) return t
        const skips = [...new Set([...(t.skips ?? []), today])]
        const completions = (t.completions ?? []).filter(c => c !== today)
        const times = { ...(t.completionTimes ?? {}) }
        delete times[today]
        return { ...t, skips, completions, completionTimes: Object.keys(times).length ? times : undefined }
      })
    )
  }

  // Undo a rest day: drop today from a routine's skips so it returns to today's
  // list. Stored as undefined when the list empties, keeping the shape clean.
  const resumeRoutine = (id: string) => {
    const today = todayStr()
    setTasks(prev =>
      prev.map(t => {
        if (t.id !== id) return t
        const skips = (t.skips ?? []).filter(s => s !== today)
        return { ...t, skips: skips.length ? skips : undefined }
      })
    )
  }

  // Turn repeating on/off for a task. Switching off keeps the task as a normal
  // one-off and clears its completion log; switching on anchors the cadence to
  // the task's createdDate (which drives the weekly weekday and the every-N-days
  // count). A 'days' routine carries its chosen weekday set and an 'interval'
  // one its every-N-days count; every other rule clears both, so the stored
  // shape stays clean.
  const setRepeat = (id: string, repeat: RepeatRule | undefined, repeatDays?: number[], repeatEvery?: number, repeatNth?: number) => {
    setTasks(prev =>
      prev.map(t =>
        t.id === id
          ? {
              ...t,
              repeat,
              repeatDays: repeat === 'days' ? repeatDays : undefined,
              repeatEvery: repeat === 'interval' || repeat === 'perWeek' || repeat === 'after' ? repeatEvery : undefined,
              // A monthly routine on a weekday of the month ("the first Monday")
              // keeps its week; any other choice, plain Monthly included, clears it.
              repeatNth: repeat === 'monthly' ? repeatNth : undefined,
              completions: repeat ? (t.completions ?? []) : undefined,
              // Completion times follow the same split: a routine keeps its
              // per-date map, a one-off its single completedAt — the other clears,
              // so the shape never carries a field the task's kind can't use.
              completionTimes: repeat ? t.completionTimes : undefined,
              completedAt: repeat ? undefined : t.completedAt,
              // A one-off carries no end date; changing cadence keeps any end set.
              repeatUntil: repeat ? t.repeatUntil : undefined,
            }
          : t
      )
    )
  }

  // Set or clear a routine's planned end date — the last day it's due. Stored as
  // undefined when cleared so a routine with no end carries no field, keeping the
  // saved shape clean. Only meaningful on a routine; a one-off has no cadence to
  // end.
  const setRepeatUntil = (id: string, repeatUntil: string | undefined) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, repeatUntil } : t)))
  }

  const setEstimate = (id: string, estimateMin: number | undefined) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, estimateMin } : t)))
  }

  const setTime = (id: string, timeMin: number | undefined) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, timeMin } : t)))
  }

  // Set or clear a task's deadline. Stored as undefined when cleared so a task
  // with no deadline carries no dueDate field, keeping the saved shape clean.
  const setDueDate = (id: string, dueDate: string | undefined) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, dueDate } : t)))
  }

  // Star a task as important, or clear the star. Stored as undefined when off so
  // the saved shape stays clean (a plain task carries no priority field).
  const setPriority = (id: string, priority: boolean) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, priority: priority || undefined } : t)))
  }

  // Replace a task's checklist of steps. Stored as undefined when empty so a
  // task with no steps carries no subtasks field, keeping the saved shape clean.
  // A routine's steps are dated today, so tomorrow they start unchecked.
  const setSubtasks = (id: string, subtasks: Subtask[]) => {
    const today = todayStr()
    setTasks(prev => prev.map(t => (t.id === id
      ? { ...t, subtasks: subtasks.length ? subtasks : undefined, stepsDate: t.repeat && subtasks.length ? today : undefined }
      : t)))
  }

  // Deleting keeps the task around briefly so it can be undone — the toast's
  // Undo button or Cmd/Ctrl+Z puts it back. The window resets with each
  // delete, so a run of deletes can be walked back in order.
  const deleteTask = (id: string) => {
    const index = tasks.findIndex(t => t.id === id)
    if (index === -1) return
    const task = tasks[index]
    setTasks(prev => prev.filter(t => t.id !== id))
    setDeleted(prev => [...prev, { task, index }])
    armUndoTimer()
  }

  // Make a copy of a task, dropped in right below the original so it lands in
  // the same section, ready to tweak. The copy starts clean — not done, no
  // completion history, and any steps reset to unchecked — while everything
  // that describes the task (its text and tags, note, time, estimate, star, and
  // repeat cadence) carries over. A fast way to set up a near-identical task, or
  // fork a routine, without retyping it. The fresh copy briefly flashes so it's
  // clear where it landed.
  const duplicateTask = (id: string) => {
    const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`
    const newId = `t${stamp}`
    setTasks(prev => {
      const index = prev.findIndex(t => t.id === id)
      if (index === -1) return prev
      const src = prev[index]
      const copy: Task = {
        ...src,
        id: newId,
        done: false,
        completedDate: undefined,
        completedAt: undefined,
        completions: src.repeat ? [] : undefined,
        completionTimes: undefined,
        count: undefined,
        countDate: undefined,
        stepsDate: undefined,
        calendarUid: undefined,
        subtasks: src.subtasks?.map((s, i) => ({ ...s, id: `s${stamp}${i}`, done: false })),
      }
      const next = [...prev]
      next.splice(index + 1, 0, copy)
      return next
    })
    setRevealId(newId)
    setTimeout(() => {
      document.getElementById(`task-${newId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }, 60)
    if (revealTimer.current) clearTimeout(revealTimer.current)
    revealTimer.current = setTimeout(() => setRevealId(null), 1800)
  }

  // Move a task to any day. The whole today / tomorrow / upcoming / carryover
  // split is driven by createdDate, so changing it is all rescheduling needs:
  // a task slides into the right section and resurfaces in Today on its day.
  // Giving a task a day also lifts it out of the Someday list (and out of
  // Waiting: its stale waitingSince is ignored without `someday`, which lets an
  // undone move restore it exactly).
  const scheduleTask = (id: string, date: string) => {
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, createdDate: date, someday: undefined } : t)))
  }

  const doToday = (id: string) => scheduleTask(id, todayStr())

  // A task swiped aside on a touch screen goes to tomorrow, with an undo toast.
  // Remember a move for the undo toast, opening a fresh undo window.
  const recordMove = (moves: Task[], to: 'today' | 'tomorrow') => {
    if (moves.length === 0) return
    setMoved({
      items: moves.map(t => ({ id: t.id, from: t.createdDate, someday: t.someday })),
      to,
      text: moves.length === 1 ? moves[0].text : undefined,
    })
    if (movedTimer.current) clearTimeout(movedTimer.current)
    movedTimer.current = setTimeout(() => setMoved(null), UNDO_WINDOW_MS)
  }

  // A block dragged along the timeline: set its new start time, with the same
  // undo toast a move between days gets, so a stray drag is one tap from undone.
  const moveToTime = (id: string, timeMin: number) => {
    const t = tasks.find(x => x.id === id)
    if (!t || t.timeMin === timeMin) return
    setTime(id, timeMin)
    setMoved({
      items: [{ id, from: t.createdDate, someday: t.someday, fromTime: t.timeMin }],
      to: 'today',
      text: t.text,
      toTime: timeMin,
    })
    if (movedTimer.current) clearTimeout(movedTimer.current)
    movedTimer.current = setTimeout(() => setMoved(null), UNDO_WINDOW_MS)
  }

  // Change a task's length from the timeline's edge handle, with the same undo
  // toast a move gets — a stray drag is one tap (or Ctrl+Z) from undone.
  const resizeTask = (id: string, estimateMin: number) => {
    const t = tasks.find(x => x.id === id)
    if (!t || t.timeMin == null || t.estimateMin === estimateMin) return
    setEstimate(id, estimateMin)
    setMoved({
      items: [{ id, from: t.createdDate, someday: t.someday, fromEstimate: t.estimateMin }],
      to: 'today',
      text: t.text,
      toTime: t.timeMin,
      toEstimate: estimateMin,
    })
    if (movedTimer.current) clearTimeout(movedTimer.current)
    movedTimer.current = setTimeout(() => setMoved(null), UNDO_WINDOW_MS)
  }

  const moveToTomorrow = (id: string) => {
    const t = tasks.find(x => x.id === id)
    if (!t) return
    scheduleTask(id, tomorrowStr())
    recordMove([t], 'tomorrow')
  }


  // Push a task to a later slot in one step — "in an hour", this afternoon or
  // evening, or tomorrow morning — for when you can't get to it now but don't
  // want to lose it or open the date and time pickers. It reschedules the task
  // to the target day and stamps the time in a single update (pulling a carried-
  // over task onto the chosen day the way scheduling does), then flashes the row
  // so it's clear where it slid to.
  const snoozeTask = (id: string, day: 'today' | 'tomorrow', timeMin: number) => {
    const date = day === 'tomorrow' ? tomorrowStr() : todayStr()
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, createdDate: date, timeMin, someday: undefined } : t)))
    setRevealId(id)
    setTimeout(() => {
      document.getElementById(`task-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }, 60)
    if (revealTimer.current) clearTimeout(revealTimer.current)
    revealTimer.current = setTimeout(() => setRevealId(null), 1800)
  }

  // Enter focus mode on a specific task rather than whatever leads the queue —
  // "I want to work on this one now." The keyboard selection is dropped so it
  // doesn't linger behind the focus view.
  const startFocusOn = (id: string) => {
    setSelectedId(null)
    setFocusStartId(id)
    setFocusMode(true)
  }

  // Park a task in the Someday list, or take it back out onto today. Someday
  // tasks are anchored to today's date so they never linger in a past or future
  // section if the flag is ever cleared some other way. Stored as undefined when
  // off, so a dated task carries no someday field.
  const setSomeday = (id: string, someday: boolean) => {
    setTasks(prev =>
      prev.map(t =>
        t.id === id
          ? { ...t, someday: someday || undefined, waitingSince: undefined, createdDate: someday ? todayStr() : t.createdDate }
          : t
      )
    )
  }

  // Hand a task off: it moves to the Waiting section (a Someday task with the
  // date it started waiting), out of today's list and counts, until it's
  // checked off or brought back with "Do today".
  const setWaiting = (id: string) => {
    const today = todayStr()
    setTasks(prev =>
      prev.map(t => (t.id === id && !t.repeat ? { ...t, someday: true, waitingSince: today, createdDate: today } : t))
    )
  }

  // Save an edited title. Phrases the add box understands are read here too, so
  // typing "3pm", "tomorrow", "for 1h", "by Fri", or "!" while editing sets that
  // instead of sitting in the title. When something beyond the words changed, a
  // toast names it and offers Undo.
  const editTask = (id: string, text: string) => {
    const t = tasks.find(x => x.id === id)
    if (!t) return
    const edit = readTitleEdit(t, text)
    setTasks(prev => prev.map(x => (x.id === id ? applyTitleEdit(x, edit) : x)))
    if (!edit.applied) return
    setEdited({ before: t, text: edit.text, summary: describeTitleEdit(edit.applied, hour12) })
    if (editedTimer.current) clearTimeout(editedTimer.current)
    editedTimer.current = setTimeout(() => setEdited(null), UNDO_WINDOW_MS)
    if (edit.applied.date || edit.applied.someday || edit.applied.repeat) {
      setRevealId(id)
      setTimeout(() => {
        document.getElementById(`task-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }, 60)
      if (revealTimer.current) clearTimeout(revealTimer.current)
      revealTimer.current = setTimeout(() => setRevealId(null), 1800)
    }
  }

  const editNote = (id: string, note: string) => {
    setTasks(prev =>
      prev.map(t => (t.id === id ? { ...t, note: note || undefined } : t))
    )
  }

  // Merge a restored backup into the current tasks. Existing tasks always win
  // on an id collision, so importing only ever adds what's new — it can't
  // overwrite or duplicate what's already here. Returns the count added so the
  // data card can report exactly what happened.
  const importTasks = (incoming: Task[], extrasRestored: boolean): number => {
    const { tasks: merged, added } = mergeTasks(tasks, incoming)
    if (added > 0) setTasks(merged)
    // Restored notes were written straight to storage; re-read them. The day
    // focus, wrap-up time and note each load once on mount, so remount them.
    if (extrasRestored) {
      setFocusLog(loadFocusLog())
      setRestoreKey(k => k + 1)
    }
    return added
  }

  // Download a backup of the current tasks — the same export the "Your data"
  // card offers, reachable in one keystroke from the command palette.
  const exportBackup = () => {
    if (tasks.length === 0) return
    const blob = new Blob([serializeExport(tasks, collectExtras())], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = exportFilename()
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    lastBackupStore.markToday()
    void requestPersistentStorage()
  }

  // One decision from the sort-out dialog, applied right away. Done reads as
  // finished today, the way checking a carried-over row off does; delete drops
  // the task (the save keeps it in Recently deleted, like a bulk delete).
  const applySort = (id: string, action: SortAction) => {
    const today = todayStr()
    const now = currentMin()
    setTasks(prev => {
      if (action === 'delete') return prev.filter(t => t.id !== id)
      return prev.map(t => {
        if (t.id !== id) return t
        if (action === 'today') return { ...t, createdDate: today, someday: undefined }
        if (action === 'tomorrow') return { ...t, createdDate: tomorrowStr(), someday: undefined }
        if (action === 'someday') return { ...t, someday: true, waitingSince: undefined, createdDate: today }
        return t.done ? t : toggledToday(t, today, now)
      })
    })
  }

  // The dialog's Back: put a task back exactly as it was before its decision,
  // in its old place if it had been deleted.
  const restoreSorted = (before: Task, index: number) => {
    setTasks(prev => {
      if (prev.some(t => t.id === before.id)) return prev.map(t => (t.id === before.id ? before : t))
      const next = [...prev]
      next.splice(Math.min(Math.max(index, 0), next.length), 0, before)
      return next
    })
  }

  // Pull every unfinished task carried over from a past day into today at once —
  // the bulk form of each row's "Do today", for mornings with a full backlog.
  const bringCarryoversToToday = () => {
    const today = todayStr()
    const isCarryover = (t: Task) => !t.repeat && !t.done && !isCalendarEvent(t) && t.createdDate < today
    recordMove(tasks.filter(isCarryover), 'today')
    setTasks(prev => prev.map(t => (isCarryover(t) ? { ...t, createdDate: today } : t)))
  }

  // Sweep today's still-to-do one-off tasks to tomorrow at once — the bulk form
  // of each row's "Move to tomorrow", for the end of a day: what you won't get
  // to now becomes tomorrow's plan rather than nagging as an overdue carryover.
  // Routines recur on their own schedule and are left alone; each moved task
  // keeps its time, estimate, notes, and steps (only its day changes).
  const moveRemainingToTomorrow = () => {
    const today = todayStr()
    const tmw = tomorrowStr()
    const isRemaining = (t: Task) => !t.repeat && !t.someday && !t.done && !isCalendarEvent(t) && t.createdDate === today
    recordMove(tasks.filter(isRemaining), 'tomorrow')
    setTasks(prev => prev.map(t => (isRemaining(t) ? { ...t, createdDate: tmw } : t)))
  }

  // Move a task next to another in the stored array — the single reorder both
  // dragging and the keyboard drive. The visible order among manually-ordered
  // tasks mirrors the array order, so splicing here reorders what's on screen.
  const reorderTask = (id: string, targetId: string) => {
    if (!id || id === targetId) return
    setTasks(prev => {
      const from = prev.findIndex(t => t.id === id)
      const to = prev.findIndex(t => t.id === targetId)
      if (from === -1 || to === -1) return prev
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
  }

  const handleDragStart = (id: string) => setDragId(id)
  const handleDragOver = (id: string) => { if (id !== dragId) setDragOverId(id) }
  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return
    reorderTask(dragId, targetId)
    setDragId(null)
    setDragOverId(null)
  }
  const handleDragEnd = () => { setDragId(null); setDragOverId(null) }

  const today = todayStr()
  // The active tag filter as a predicate. With no filter it passes everything,
  // so the unfiltered path is a no-op. Tags are read from each task's own text.
  const matchesTag = (t: Task) => !activeTag || extractTags(t.text).includes(activeTag)
  // A routine renders as a fresh instance each day it's due, with its done-state
  // read from the per-day completion log. One-off tasks pass through unchanged,
  // so all the logic below treats both kinds the same via `t.done`.
  const view = (t: Task): Task =>
    t.repeat ? { ...t, done: isCompletedOn(t, today) } : t
  // Today = one-off tasks created today, plus any routines due today. Someday
  // tasks are held out — they wait in their own list until scheduled. A routine
  // taken as a rest day today is held out too (see the Skipped section below).
  // A task carried over from a past day and checked off today joins today's
  // finished list, so checking it off where it sits reads like any other.
  // Filtering the full array preserves order, so drag-reordering still works.
  const todayTasks = tasks
    .filter(t =>
      t.repeat
        ? isDueOn(t, today) && !isSkippedOn(t, today)
        : !t.someday && (t.createdDate === today || (t.done && t.completedDate === today && t.createdDate < today))
    )
    .map(view)
  // Routines rested today — due, but deliberately skipped. Held out of every
  // count and the agenda above (so a rest day never nags or blocks "all done"),
  // and shown in their own quiet section with a one-tap way back.
  const skippedToday = tasks.filter(t => t.repeat && isDueOn(t, today) && isSkippedOn(t, today))
  // Tasks with a time of day lead the list in chronological order, turning the
  // day into a quiet agenda; untimed tasks keep their manual order below (sort
  // is stable, so dragging still works among them).
  const byTime = (a: Task, b: Task) => {
    if (a.timeMin == null && b.timeMin == null) return 0
    if (a.timeMin == null) return 1
    if (b.timeMin == null) return -1
    return a.timeMin - b.timeMin
  }
  // Starred tasks float to the top — but only among untimed tasks, so the
  // timed agenda (and the "now" line dropped into it) keeps its chronological
  // order. Sort is stable, so manual order holds within each priority group and
  // drag-to-reorder still works.
  const byPriorityTime = (a: Task, b: Task) => {
    const t = byTime(a, b)
    if (t !== 0) return t
    return (b.priority ? 1 : 0) - (a.priority ? 1 : 0)
  }
  // Finished tasks sink below what's still left, so the work that remains
  // stays at the top where your attention is. Relative order is preserved
  // within each group, and reordering still works (drag keys off task ids).
  const todayActive = todayTasks.filter(t => !t.done).sort(byPriorityTime)
  const todayDone = todayTasks.filter(t => t.done)
  // Today's timed tasks — done and still-to-do alike — in time order, for the
  // day timeline's spatial read of the day. The full day (not a tag-filtered
  // slice) so the shape stays honest; a tap on a block clears any filter anyway.
  const timelineTasks = todayTasks.filter(t => t.timeMin != null).sort(byTime)
  // Today's still-to-do one-off tasks — what "move remaining to tomorrow" acts
  // on. Routines are excluded (they recur on their own schedule), so the count
  // and the action always agree.
  const movableToTomorrow = todayActive.filter(t => !t.repeat && !isCalendarEvent(t)).length

  // Copy today's plan to the clipboard as a plain-text checklist — the whole
  // day in the order it's shown (still-to-do first, then finished), so it can
  // be pasted into a standup note, a message, or a journal. Reads the full day,
  // not a tag-filtered slice, to match the counts and the tab. A short toast
  // confirms it, since the palette closes on run and leaves no other signal.
  const copyText = useCallback(async (text: string, what: 'plan' | 'standup') => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
    try {
      await navigator.clipboard.writeText(text)
      setCopied({ what, ok: true })
    } catch {
      setCopied({ what, ok: false })
    }
    copiedTimer.current = setTimeout(() => setCopied(null), 2200)
  }, [])
  const copyTodayPlan = useCallback((ordered: Task[]) => {
    if (ordered.length === 0) return
    copyText(formatPlanText(ordered, formatDate(), isHour12()), 'plan')
  }, [copyText])
  // Copy a standup update: what got finished on the last day anything was
  // (yesterday, or Friday on a Monday), then today's list. Tags are left out so
  // it pastes cleanly into a team chat.
  const copyStandup = () => copyText(formatStandupText(tasks, [...todayActive, ...todayDone], isHour12()), 'standup')
  const hasPastDone = tasks.some(t => (t.repeat ? (t.completions?.length ?? 0) > 0 : t.done && !!t.completedDate && t.completedDate < today))
  // Hand today's timed tasks to a real calendar (.ics) so their alarms reach you
  // even when this tab is closed — the one thing the in-app reminders can't do.
  // Only timed, still-to-do tasks become events; the file is built locally and
  // downloaded, nothing is sent anywhere.
  const downloadTodayCalendar = () => {
    const events = todayActive.filter(t => t.timeMin != null)
    if (events.length === 0) return
    const blob = new Blob([tasksToICS(events, today, new Date())], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = icsFilename(today)
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }
  // The other direction: bring events in from a calendar file — a meeting
  // invite from an email, or a calendar exported from Google, Apple or Outlook.
  // The file is read here and shown for review first (CalendarImport); the
  // chosen events become timed tasks on their own days, marked as events so an
  // unchecked one stays on its day instead of carrying over.
  const openCalendarFile = () => calInputRef.current?.click()
  const readCalendarFile = (file: File) => {
    file.text().then(text => setCalFile({ name: file.name, text }), () => setCalFile({ name: file.name, text: '' }))
  }
  const addCalendarEvents = (events: CalendarEvent[]) => {
    const stamp = Date.now()
    const fresh = events.map((e, i): Task => ({
      id: `t${stamp}${i.toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      text: e.title,
      done: false,
      createdDate: e.date,
      ...(e.startMin !== null ? { timeMin: e.startMin } : {}),
      ...(e.startMin !== null && e.durationMin > 0 ? { estimateMin: Math.min(e.durationMin, 1440 - e.startMin) } : {}),
      ...(e.note ? { note: e.note } : {}),
      calendarUid: e.key,
    }))
    setTasks(prev => [...prev, ...fresh])
  }
  // A calendar file dropped anywhere on the page opens the same review.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files')
    const onOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault() }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      const file = [...(e.dataTransfer?.files ?? [])].find(f => /\.ics$/i.test(f.name) || f.type === 'text/calendar')
      if (file) file.text().then(text => setCalFile({ name: file.name, text }), () => {})
    }
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])
  const calendarKeys = new Set(tasks.flatMap(t => (t.calendarUid ? [t.calendarUid] : [])))
  // Print today's plan as a clean paper sheet. The browser's own print dialog
  // handles the rest; DayPrintSheet (rendered below, portalled to <body>) is
  // what the print stylesheet reveals, so this is just the trigger.
  const printTodayPlan = () => window.print()
  // The visible slices — what a tag filter actually narrows down. Everything
  // else (counts, reminders, the celebration) keeps reading the full lists, so
  // the filter stays a lens over the day rather than a change to it.
  const vTodayActive = todayActive.filter(matchesTag)
  const vTodayDone = todayDone.filter(matchesTag)
  // The keyboard-navigable list: today's tasks in the order they're rendered,
  // still-to-do first and finished below. Carryovers and upcoming days are left
  // out — their primary key action ("Do today") differs, so Space wouldn't have
  // one clear meaning there. Kept in a ref for the global key handler above.
  // Folded-away finished tasks aren't navigable — nor are ones a filter hides.
  const navList = [...vTodayActive, ...(showCompleted ? vTodayDone : [])]
  // Move the keyboard-selected task within its manually-ordered group — the
  // untimed, still-to-do tasks of the same priority, which is exactly what drag
  // reorders. Timed tasks keep their chronological order and finished ones their
  // place, so neither is movable this way. The selection is tracked by id, so it
  // rides along with the task as it shifts.
  const reorderSelected = (id: string, dir: 1 | -1) => {
    const sel = navList.find(t => t.id === id)
    if (!sel || sel.timeMin != null || sel.done) return
    const group = navList.filter(t => t.timeMin == null && !t.done && !!t.priority === !!sel.priority)
    const target = group[group.findIndex(t => t.id === id) + dir]
    if (target) reorderTask(id, target.id)
  }
  // Which move directions are live for a task — the same manual group
  // reorderSelected acts on, so the touch "Move up"/"Move down" actions offer a
  // direction only when it would actually move the task. Timed and finished
  // tasks (kept in their own fixed order) offer neither.
  const moveOptions = (id: string): { up: boolean; down: boolean } => {
    const sel = navList.find(t => t.id === id)
    if (!sel || sel.timeMin != null || sel.done) return { up: false, down: false }
    const group = navList.filter(t => t.timeMin == null && !t.done && !!t.priority === !!sel.priority)
    const i = group.findIndex(t => t.id === id)
    return { up: i > 0, down: i >= 0 && i < group.length - 1 }
  }
  // Keep the global key handler's refs current after each commit (assigning
  // refs during render isn't allowed). A stale selection needs no cleanup — a
  // task that leaves the list simply matches no row (no ring), and the next
  // j/k reselects from the top.
  useEffect(() => {
    navRef.current = navList
    selectedRef.current = selectedId
    actionsRef.current = { toggle: toggleTask, del: deleteTask, reorder: reorderSelected }
    activeTagRef.current = activeTag
  })
  // The live agenda. Timed tasks lead the list in time order, so a single "now"
  // line dropped after the ones that have already started turns today into a
  // real timeline — everything above the line is behind you, everything below
  // is still ahead. The line only appears once there's a timed task to anchor it.
  const timedActive = todayActive.filter(t => t.timeMin != null)
  // When the day is running behind, the one-step catch-up: the rest of the timed
  // plan slides later so the earliest late task starts now (see catchUpShift).
  // Read only after hydration, since it depends on the clock.
  const catchUp = mounted ? catchUpShift(todayActive.filter(t => !isCalendarEvent(t)), nowMin) : null
  const shiftLabel = catchUp
    ? `Shift ${catchUp.ids.length === 1 ? 'the late task' : `${catchUp.ids.length} timed tasks`} ${formatDuration(catchUp.delta)} later`
    : ''
  const shiftRestLater = () => {
    if (!catchUp) return
    const ids = new Set(catchUp.ids)
    const left = catchUp.skipped > 0 ? `, ${catchUp.skipped} kept` : ''
    applyBulk(
      tasks.filter(t => ids.has(t.id)),
      t => ({ ...t, timeMin: t.timeMin! + catchUp.delta }),
      `Shifted ${countLabel(catchUp.ids.length)} ${formatDuration(catchUp.delta)} later${left}`
    )
  }
  // Time-block the rest of the day: today's untimed one-offs get start times in
  // the free time between timed tasks, from now until the wrap-up time (or
  // FIT_DEFAULT_END_MIN when none is set). See fitIntoDay. Read only after
  // hydration, since it depends on the clock and the stored wrap-up time.
  const fitEndMin = mounted ? (loadDayTarget()[today] ?? FIT_DEFAULT_END_MIN) : 0
  const dayFit = mounted ? fitIntoDay(todayActive, nowMin, fitEndMin) : null
  const canFit = !!dayFit && dayFit.placed.length > 0
  const fitLabel = canFit
    ? `Fit ${dayFit.placed.length === 1 ? '1 untimed task' : `${dayFit.placed.length} untimed tasks`} into free time`
    : ''
  const fitRestIntoDay = () => {
    // Re-read the clock and the wrap-up time, which may have changed since render.
    const end = loadDayTarget()[today] ?? FIT_DEFAULT_END_MIN
    const fit = fitIntoDay(todayActive, currentMin(), end)
    if (fit.placed.length === 0) return
    const at = new Map(fit.placed.map(p => [p.id, p]))
    const first = Math.min(...fit.placed.map(p => p.timeMin))
    const left = fit.left > 0 ? `; ${fit.left} didn’t fit before ${formatTime(end, hour12)}` : ''
    applyBulk(
      tasks.filter(t => at.has(t.id)),
      t => ({ ...t, timeMin: at.get(t.id)!.timeMin, estimateMin: at.get(t.id)!.estimateMin }),
      `Scheduled ${countLabel(fit.placed.length)} from ${formatTime(first, hour12)}${left}`
    )
  }
  // The now-line and "up next" hint sit among the *visible* timed tasks, so they
  // stay correct when a filter hides some; reminders below still watch them all.
  const showNowLine = mounted && vTodayActive.some(t => t.timeMin != null)
  const startedCount = vTodayActive.filter(t => t.timeMin != null && t.timeMin <= nowMin).length
  // The next timed task still ahead gets a quiet "in 25m" hint, so what's coming
  // up — and how soon — reads at a glance without crowding the rest of the list.
  const nextUp = vTodayActive.find(t => t.timeMin != null && t.timeMin > nowMin)
  // Which of today's still-to-do timed tasks collide — a quiet heads-up against
  // double-booking, so a 10 AM call landing inside a 9–11 AM block doesn't slip
  // by. Read from the whole day's active agenda (not a tag-filtered slice), so a
  // clash is flagged even when the task it hits is hidden by a filter; the pill
  // then shows on whichever conflicting rows are on screen.
  const conflictAdj = timeBlockConflicts(
    todayActive.filter(t => t.timeMin != null).map(t => ({ id: t.id, timeMin: t.timeMin!, estimateMin: t.estimateMin }))
  )
  // Turn the raw overlaps into the row's tooltip: one clash names the other task
  // and its time; several are summed. The pill itself just reads "overlaps".
  const conflictLabel = (id: string): string | undefined => {
    const others = conflictAdj.get(id)
    if (!others || others.length === 0) return undefined
    if (others.length > 1) return `Overlaps ${others.length} other timed tasks`
    const other = todayActive.find(t => t.id === others[0])
    if (!other) return 'Overlaps another timed task'
    const when = other.estimateMin ? formatTimeRange(other.timeMin!, other.estimateMin, hour12) : formatTime(other.timeMin!, hour12)
    return `Overlaps “${stripTags(other.text)}” (${when})`
  }
  // Reminders watch today's still-to-do timed tasks: finishing, deleting, or
  // rescheduling one cancels its pending notification automatically.
  const reminders = useReminders(
    timedActive.map(t => ({ id: t.id, timeMin: t.timeMin!, text: t.text })),
    {
      // Only ever checks off (never back on), so a repeated message is harmless.
      onDone: id => {
        const today = todayStr()
        const now = currentMin()
        setTasks(prev => prev.map(t => {
          if (t.id !== id) return t
          const done = t.repeat ? (t.completions ?? []).includes(today) : t.done
          return done ? t : toggledToday(t, today, now)
        }))
      },
      // A click on the notification itself: show the task in the list.
      onOpen: id => {
        setRevealId(id)
        setTimeout(() => {
          document.getElementById(`task-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        }, 60)
        if (revealTimer.current) clearTimeout(revealTimer.current)
        revealTimer.current = setTimeout(() => setRevealId(null), 1800)
      },
    }
  )
  // The day header's "More" menu — each entry only when it has something to act
  // on. Reminders reads as a checkbox item with its On/Off state, since the
  // menu now holds the toggle.
  const dayMenuItems: DayMenuItem[] = [
    ...(todayTasks.length > 0
      ? [
          { id: 'copy', label: 'Copy plan as text', icon: <ClipboardIcon className="h-4 w-4" />, run: () => copyTodayPlan([...todayActive, ...todayDone]) },
          { id: 'standup', label: 'Copy standup update', icon: <ChatBubblesIcon className="h-4 w-4" />, run: copyStandup },
          { id: 'print', label: 'Print plan', icon: <PrinterIcon className="h-4 w-4" />, run: printTodayPlan },
        ]
      : []),
    ...(todayTasks.length > 0
      ? [{ id: 'select', label: 'Select tasks', icon: <SelectIcon className="h-4 w-4" />, run: () => startSelecting() }]
      : []),
    ...(timedActive.length > 0
      ? [{ id: 'ics', label: 'Add timed tasks to calendar', icon: <CalendarPlusIcon className="h-4 w-4" />, run: downloadTodayCalendar }]
      : []),
    { id: 'ics-in', label: 'Add events from a calendar file', icon: <CalendarInIcon className="h-4 w-4" />, run: openCalendarFile },
    ...(catchUp
      ? [{ id: 'shift-later', label: shiftLabel, icon: <ShiftLaterIcon className="h-4 w-4" />, run: shiftRestLater }]
      : []),
    ...(canFit
      ? [{ id: 'fit-day', label: fitLabel, icon: <FitDayIcon className="h-4 w-4" />, run: fitRestIntoDay }]
      : []),
    // The bulk "move the rest to tomorrow", always here; the inline link under
    // the list only appears later in the day (see WRAP_UP_FROM_MIN).
    ...(movableToTomorrow > 0
      ? [{
          id: 'move-tomorrow',
          label: `Move ${movableToTomorrow} to tomorrow`,
          icon: <ToTomorrowIcon className="h-4 w-4" />,
          run: moveRemainingToTomorrow,
        }]
      : []),
    ...(reminders.supported && timedActive.length > 0
      ? [{
          id: 'reminders',
          label: 'Reminders',
          icon: reminders.enabled ? <BellIcon className="h-4 w-4" /> : <BellSlashIcon className="h-4 w-4" />,
          run: reminders.toggle,
          checked: reminders.enabled,
        }]
      : []),
  ]
  // Routines never carry over or queue for tomorrow — they reappear on schedule.
  const carryovers = tasks.filter(t => !t.repeat && !t.someday && !isCalendarEvent(t) && t.createdDate < today && !t.done).sort(byPriorityTime)
  // Sorting out goes through them in the order they're listed: newest day first,
  // and within a day as the rows stand.
  const openSort = () => setSortIds([...carryovers].sort((a, b) => b.createdDate.localeCompare(a.createdDate)).map(t => t.id))
  const vCarryovers = carryovers.filter(matchesTag)
  // The free stretch from now until the next timed task, and the untimed tasks
  // (today's and carried-over, within any tag filter) whose estimate fits in
  // it: starred first, then the nearest deadline, then list order — up to three.
  // The next task is read from the whole day so a hidden one still bounds the
  // gap. Nothing is offered while a timed block is running, when the gap is
  // under 10 minutes, or once focus mode is on.
  const freeSlot: FreeSlot | undefined = (() => {
    if (!mounted || focusMode) return undefined
    const inBlock = todayActive.some(
      t => t.timeMin != null && t.estimateMin && t.timeMin <= nowMin && nowMin < t.timeMin + t.estimateMin
    )
    if (inBlock) return undefined
    const ahead = todayActive.filter(t => t.timeMin != null && t.timeMin > nowMin).map(t => t.timeMin!)
    if (ahead.length === 0) return undefined
    const untilMin = Math.min(...ahead)
    const gap = untilMin - nowMin
    if (gap < 10) return undefined
    const fits = [...vTodayActive, ...vCarryovers]
      .filter(t => t.timeMin == null && !!t.estimateMin && t.estimateMin <= gap)
      .map((t, i) => ({ t, i }))
      .sort(
        (a, b) =>
          (b.t.priority ? 1 : 0) - (a.t.priority ? 1 : 0) ||
          (a.t.dueDate ?? '9999').localeCompare(b.t.dueDate ?? '9999') ||
          a.i - b.i
      )
      .slice(0, 3)
      .map(x => x.t)
    return { untilMin, fits, onPick: startFocusOn }
  })()
  // Grouped by the day each was meant for, most-recent day first, so a task's
  // real age is honest — one left over from last week no longer hides under
  // "yesterday". Mirrors the upcoming section; within a day, byPriorityTime
  // order carries over from the sort above.
  const carryoverDays = [...new Set(vCarryovers.map(t => t.createdDate))]
    .sort()
    .reverse()
    .map(date => ({ date, items: vCarryovers.filter(t => t.createdDate === date) }))
  // Tasks scheduled past today — they wait in their own per-day sections and
  // slot into Today automatically when their day arrives. Grouped by date and
  // shown soonest-first; YYYY-MM-DD sorts chronologically as plain strings.
  const upcoming = tasks.filter(t => !t.repeat && !t.someday && t.createdDate > today)
  // Calendar events past tomorrow stay out of Today's list (a fortnight of
  // meetings would bury it); the Week and Month views show them, and a line
  // under the list says how many there are.
  const tomorrowDate = tomorrowStr()
  const laterEvents = upcoming.filter(t => isCalendarEvent(t) && t.createdDate > tomorrowDate).filter(matchesTag)
  const vUpcoming = upcoming.filter(matchesTag).filter(t => !isCalendarEvent(t) || t.createdDate <= tomorrowDate)
  const upcomingDays = [...new Set(vUpcoming.map(t => t.createdDate))]
    .sort()
    .map(date => ({ date, items: vUpcoming.filter(t => t.createdDate === date).sort(byPriorityTime) }))
  // The Someday list — captured tasks with no day yet, waiting until you're
  // ready to schedule one or bring it to today. Starred ones lead; the rest
  // keep the order they were added in. Routines are never someday tasks.
  const somedayTasks = tasks.filter(t => t.someday && !t.repeat && !isWaiting(t)).sort(byPriorityTime)
  const vSomeday = somedayTasks.filter(matchesTag)
  // Waiting on someone else — Someday tasks with a hand-off date, shown in their
  // own section, longest-waiting first, so the ones due a nudge lead.
  const waitingTasks = tasks
    .filter(isWaiting)
    .sort((a, b) => (a.waitingSince ?? '').localeCompare(b.waitingSince ?? ''))
  const vWaiting = waitingTasks.filter(matchesTag)
  const vSkipped = skippedToday.filter(matchesTag)
  // How many tasks the current filter is showing across every section — the
  // count on the filter bar, and what tells the filtered empty state to appear.
  const filterCount = vTodayActive.length + vTodayDone.length + vCarryovers.length + vUpcoming.length + vSomeday.length + vWaiting.length
  // Every distinct tag in play across the day's rendered rows, with how many
  // tasks carry it — the contents of the tag bar. Counted from the *unfiltered*
  // universe (the same rows search sees) so the bar stays put no matter which
  // tag is active. Sorted busiest-first, ties broken by name so the order holds.
  const universe = [...todayActive, ...todayDone, ...carryovers, ...upcoming, ...waitingTasks, ...somedayTasks]
  const tagCounts = new Map<string, number>()
  for (const t of universe) {
    for (const tag of extractTags(t.text)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  }
  const tagList = [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
  // Keep an active tag on the bar even once its last task is gone (all finished
  // and folded, or deleted), so the filter is always clearable from here — the
  // filtered empty state offers the same way out.
  if (activeTag && !tagCounts.has(activeTag)) tagList.push({ tag: activeTag, count: 0 })
  // Everything currently on screen, flattened for search: today's tasks (with a
  // routine's cadence as its context), what's carried over from past days,
  // what's planned ahead, and the Someday backlog. Every entry maps to a
  // rendered row, so revealing one always finds its element.
  const searchTask = (t: Task, context: string): TaskResult => ({
    id: t.id,
    // Raw text, so a query still matches a task by its tag ("#work" or "work");
    // the hashtag also reads fine in the result row.
    text: t.text,
    context,
    done: t.done,
    run: () => revealTask(t.id),
  })
  const taskResults: TaskResult[] = [
    ...todayActive.map(t => searchTask(t, t.repeat ? repeatContext(t) : 'Today')),
    ...todayDone.map(t => searchTask(t, t.repeat ? repeatContext(t) : 'Today')),
    ...carryovers.map(t => searchTask(t, formatPastDayLabel(t.createdDate))),
    ...upcoming.map(t => searchTask(t, formatDayLabel(t.createdDate))),
    ...waitingTasks.map(t => searchTask(t, 'Waiting')),
    ...somedayTasks.map(t => searchTask(t, 'Someday')),
  ]
  // Deadlines at risk of slipping: an unfinished task whose "due" chip only
  // shows on its own row — parked in Someday, scheduled for a later day, or
  // carried over from a past one — can go overdue unseen. Gather those that are
  // overdue or due within a day (tone 'overdue' or 'soon') and lift them to the
  // top, earliest deadline first. Today's active tasks are left out; they're
  // already at the top of the list with their own chip. Sorting by the date
  // string is chronological because it's YYYY-MM-DD, so overdue leads, then
  // today, then tomorrow.
  const dueCandidate = (t: Task, where: string): (DueItem & { on: string }) | null => {
    if (t.done || !t.dueDate) return null
    const due = formatDue(t.dueDate, today)
    if (!due || due.tone === 'later') return null
    return { id: t.id, text: stripTags(t.text), where, label: due.label, tone: due.tone, on: t.dueDate, run: () => revealTask(t.id) }
  }
  const comingDue: DueItem[] = [
    ...carryovers.map(t => dueCandidate(t, formatPastDayLabel(t.createdDate))),
    ...upcoming.map(t => dueCandidate(t, formatDayLabel(t.createdDate))),
    ...waitingTasks.map(t => dueCandidate(t, 'Waiting')),
    ...somedayTasks.map(t => dueCandidate(t, 'Someday')),
  ]
    .filter((x): x is DueItem & { on: string } => x !== null)
    .sort((a, b) => a.on.localeCompare(b.on))
  const doneCount = todayTasks.filter(t => t.done).length
  const allDone = todayTasks.length > 0 && doneCount === todayTasks.length && carryovers.length === 0
  // The daily consistency streak — days in a row with at least one task done,
  // counting back from today (today is a grace day). Surfaced quietly in the
  // header so momentum is visible on every visit, not only once the day's fully
  // checked off. Reads the same completion history the recap and calendar use.
  const streak = activityStreak(tasks)
  // A gentle read on how full today is. Only today's estimated tasks count, so
  // the number stays honest and never nags when nothing's been estimated.
  const plannedMin = todayTasks.reduce((sum, t) => sum + (t.estimateMin ?? 0), 0)
  const doneMin = todayTasks.filter(t => t.done).reduce((sum, t) => sum + (t.estimateMin ?? 0), 0)
  // What's still estimated but unfinished, and roughly when it would wrap up:
  // timed tasks hold their place on the clock and the rest fills the free time
  // around them from now on. A quiet read on whether today's plan actually fits
  // before the day is out; it ticks with the clock. Past 1440 (midnight) it
  // stops guessing a time and says so plainly.
  const remainingMin = plannedMin - doneMin
  const projectedFinish = remainingMin > 0 ? projectFinish(nowMin, todayTasks) : null
  // Seconds of focused work logged across today — the day's actual time on task,
  // shown beside the plan's estimates so the two can be read against each other.
  const focusedTodaySec = daySeconds(focusLog, today)
  // Focus mode shows only the single next thing to do — your active today
  // tasks come first, then anything carried over — so the rest can wait. It
  // follows the filter, so focusing while sliced to a tag steps through that tag.
  // If a specific task was chosen ("Focus on this"), it leads the queue; the
  // rest follow in their normal order. Should that task leave the queue — it's
  // completed, rescheduled, or filtered out — the lead falls away and focus
  // resumes from the top, so nothing gets stuck on a task that's no longer there.
  const baseFocusQueue = [...vTodayActive, ...vCarryovers]
  const focusLead = focusStartId ? baseFocusQueue.find(t => t.id === focusStartId) : undefined
  const focusQueue = focusLead
    ? [focusLead, ...baseFocusQueue.filter(t => t.id !== focusStartId)]
    : baseFocusQueue
  const focusTask = focusQueue[0]
  const focusRemaining = Math.max(0, focusQueue.length - 1)
  // Only truly "in focus" when there's something to focus on; this guarantees
  // exactly one of the two views below renders, with no auto-exit effect.
  const inFocus = focusMode && !!focusTask
  // Focus mode's optional floating window. Leaving focus — Exit, Esc, or the
  // last task checked off — closes it too.
  const floating = useFloatingWindow()
  const closeFloating = floating.close
  useEffect(() => {
    if (!inFocus) closeFloating()
  }, [inFocus, closeFloating])

  // --- Selection mode ------------------------------------------------------
  // Everything currently drawn as a row can be picked: today's tasks (finished
  // ones too, while shown), carried-over, upcoming, and Someday. A tag filter or
  // a folded Completed section narrows it, so "Select all" means what you see.
  const selectMode = selecting && !inFocus
  const selectable = [...vTodayActive, ...(showCompleted ? vTodayDone : []), ...vCarryovers, ...vUpcoming, ...vWaiting, ...vSomeday]
  const pickedTasks = selectMode ? selectable.filter(t => picked.has(t.id)) : []
  const pickedMovable = pickedTasks.filter(t => !t.repeat)
  const pickedAllDone = pickedTasks.length > 0 && pickedTasks.every(t => t.done)
  const isPicked = (id: string) => selectMode && picked.has(id)
  const togglePick = (id: string) =>
    setPicked(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const selectAll = () => setPicked(new Set(selectable.map(t => t.id)))
  const startSelecting = (firstId?: string) => {
    setSelectedId(null)
    setFocusMode(false)
    setPicked(new Set(firstId ? [firstId] : []))
    setSelecting(true)
  }
  const stopSelecting = () => {
    setSelecting(false)
    setPicked(new Set())
  }
  useEffect(() => {
    selectingRef.current = selectMode
    selectAllRef.current = selectAll
  })

  // Apply one change to every picked task, remembering each as it was so the
  // toast's Undo (or Ctrl+Z) puts them all back. Selection mode ends after.
  const applyBulk = (targets: Task[], change: (t: Task) => Task | null, summary: string) => {
    if (targets.length === 0) return
    const ids = new Set(targets.map(t => t.id))
    const before = tasks.flatMap((task, index) => (ids.has(task.id) ? [{ task, index }] : []))
    setTasks(prev => prev.flatMap(t => {
      if (!ids.has(t.id)) return [t]
      const next = change(t)
      return next ? [next] : []
    }))
    setDeleted([])
    setMoved(null)
    setEdited(null)
    setBulk({ before, summary })
    if (bulkTimer.current) clearTimeout(bulkTimer.current)
    bulkTimer.current = setTimeout(() => setBulk(null), UNDO_WINDOW_MS)
    stopSelecting()
  }
  const countLabel = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`
  const bulkDone = () => {
    const today = todayStr()
    const now = currentMin()
    // Mark not done only when every pick is already done; otherwise check off
    // the ones still open and leave the finished ones as they are.
    const undo = pickedAllDone
    const targets = undo ? pickedTasks : pickedTasks.filter(t => !t.done)
    applyBulk(targets, t => toggledToday(t, today, now), `${undo ? 'Marked' : 'Checked off'} ${countLabel(targets.length)}${undo ? ' not done' : ''}`)
  }
  const bulkMoveTo = (date: string) => {
    const label = date === tomorrowStr() ? 'tomorrow' : date === todayStr() ? 'today' : formatDayLabel(date)
    applyBulk(pickedMovable, t => ({ ...t, createdDate: date, someday: undefined }), `Moved ${countLabel(pickedMovable.length)} to ${label}`)
  }
  const bulkSomeday = () =>
    applyBulk(pickedMovable, t => ({ ...t, someday: true, waitingSince: undefined, createdDate: todayStr() }), `Moved ${countLabel(pickedMovable.length)} to Someday`)
  const bulkDelete = () => applyBulk(pickedTasks, () => null, `Deleted ${countLabel(pickedTasks.length)}`)
  // Wrap a task row so selection mode can pick it.
  const pickable = (task: Task, row: React.ReactNode) => (
    <SelectableRow key={task.id} active={selectMode} selected={isPicked(task.id)} text={task.text} onToggle={() => togglePick(task.id)}>
      {row}
    </SelectableRow>
  )

  // Surface what's left in the browser tab, so a pinned or background tab
  // tells you how many tasks remain at a glance — no need to switch to it.
  // "Remaining" = today's unfinished tasks plus anything carried over.
  const remaining = todayActive.length + carryovers.length
  useEffect(() => {
    document.title = remaining > 0 ? `(${remaining}) Better Every Day` : 'Better Every Day'
    return () => {
      document.title = 'Better Every Day'
    }
  }, [remaining])

  useEffect(() => {
    if (allDone && !prevAllDone.current) {
      setShowConfetti(true)
      const timer = setTimeout(() => setShowConfetti(false), 3500)
      prevAllDone.current = true
      return () => clearTimeout(timer)
    }
    if (!allDone) prevAllDone.current = false
  }, [allDone])

  // What the add box would create as you type — used to preview a recognized
  // schedule (and the title with its phrase removed) before you commit. When
  // the box holds several lines it's a brain dump, so the preview switches to a
  // plain count of how many tasks will be added instead.
  const addLineCount = newText.split(/\r?\n/).filter(l => l.trim()).length
  // The tasks the box will actually create: a pasted list's bullets and
  // headings dropped, checked items counted apart as already done.
  const addItems = expandTimes(readPastedLines(newText))
  // A single line that names several times previews each of them.
  const lineTimes =
    addLineCount < 2 && addItems.length > 1
      ? addItems.map(i => parseQuickAdd(i.text).timeMin).filter((t): t is number => t != null)
      : null
  const addDoneCount = addItems.filter(i => i.done).length
  const parsedLine = parseQuickAdd(addLineCount < 2 ? addItems[0]?.text ?? newText : newText)
  // A line starting "Waiting on …" previews as a waiting task (see buildTask).
  const previewWaiting = !parsedLine.repeat && !parsedLine.date ? readWaiting(parsedLine.text) : null
  const parsed = previewWaiting
    ? { ...parsedLine, text: previewWaiting, someday: false, schedule: { kind: 'waiting' as const, label: 'Waiting on' } }
    : parsedLine
  // Tags recognized in a single-line entry, previewed as chips so a "#work"
  // typed inline is seen before it's added.
  const previewTags = extractTags(newText)

  // The tag a new task will pick up from the active filter (add-in-context),
  // shown as a hint by the add box and in the preview so it's never a surprise.
  // Null when nothing is filtered or the line already carries that tag.
  const autoTag = activeTag && !previewTags.includes(activeTag) ? activeTag : null

  // The tags you've already used, most-used first — offered under the add box so
  // a tag can be reused in a tap instead of retyped from memory (and spelled the
  // same way every time, so a stray "#wrok" never splinters a filter). Read from
  // the task text like every other tag, so nothing new is stored. The ones
  // already in the current draft drop out of the list, and it's capped so a long
  // history of tags never floods the box.
  const draftTags = new Set(previewTags)
  const tagUse = new Map<string, number>()
  for (const t of tasks) {
    for (const tag of extractTags(t.text)) tagUse.set(tag, (tagUse.get(tag) ?? 0) + 1)
  }
  const tagSuggestions = [...tagUse.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag)
    .filter(tag => !draftTags.has(tag))
    .slice(0, 8)

  // Append a tag to the add box and keep composing — a trailing space so the
  // next word (or another tag) follows cleanly. A tag written after a schedule
  // phrase ("Gym 6pm #health") still reads the time behind it, so appending at
  // the end is always safe.
  const addTagToDraft = (tag: string) => {
    setNewText(prev => {
      const base = prev.replace(/\s+$/, '')
      return base ? `${base} #${tag} ` : `#${tag} `
    })
    inputRef.current?.focus()
  }

  // Task titles you've entered before, offered as you type so a task you add
  // often — "Standup", "Walk the dog" — is one tap to reuse instead of retyping
  // it (and its #tags, which ride along in the stored text). Read from the text
  // already on your tasks, so nothing new is saved. A title is ranked by how
  // often it's been used, then how recently, and shown only when what you've
  // typed is a substring of it — a prefix match leads. Held to a single line
  // (a brain dump appends to the wrong one), and to a real query so the resting
  // box and a first keystroke stay quiet.
  const suggestQuery = addLineCount < 2 ? newText.trim() : ''
  const suggestQueryLower = suggestQuery.toLowerCase()
  const taskUse = new Map<string, { count: number; last: string }>()
  if (suggestQuery.length >= 2) {
    for (const t of tasks) {
      const text = t.text.trim()
      if (!text) continue
      const prev = taskUse.get(text)
      const created = t.createdDate ?? ''
      if (prev) {
        prev.count++
        if (created > prev.last) prev.last = created
      } else {
        taskUse.set(text, { count: 1, last: created })
      }
    }
  }
  const taskSuggestions =
    suggestQuery.length >= 2
      ? [...taskUse.entries()]
          .filter(([text]) => {
            const lower = text.toLowerCase()
            return lower.includes(suggestQueryLower) && lower !== suggestQueryLower
          })
          .sort((a, b) => {
            // Prefix matches lead, then most-used, then most-recent, then A–Z.
            const ap = a[0].toLowerCase().startsWith(suggestQueryLower) ? 0 : 1
            const bp = b[0].toLowerCase().startsWith(suggestQueryLower) ? 0 : 1
            if (ap !== bp) return ap - bp
            if (b[1].count !== a[1].count) return b[1].count - a[1].count
            if (b[1].last !== a[1].last) return b[1].last.localeCompare(a[1].last)
            return a[0].localeCompare(b[0])
          })
          .map(([text]) => text)
          .slice(0, 6)
      : []
  // Inline #tag completion — while the box's last token is a tag being typed
  // ("Email Sam #wo"), offer the tags you already use that it could become, in
  // the flow of typing. It's the keyboard counterpart to the tap-a-chip row
  // below: a tag finishes without lifting your hands or misspelling it into a
  // new, split filter. Keys off the end of the text (a bare "#" offers them
  // all), so editing mid-line never triggers it; the boundary rule matches how
  // tags are read everywhere else, so "email#x" is left alone.
  const tagTokenMatch = newText.match(/(?:^|\s)#([a-zA-Z][\w-]*)?$/)
  const tagPartial = tagTokenMatch ? (tagTokenMatch[1] ?? '').toLowerCase() : null
  const tagCompletions =
    tagPartial != null
      ? (() => {
          // Tags used earlier in the same draft drop out — you can't tag a task
          // twice — while the partial itself stays a candidate to complete.
          const used = new Set(extractTags(newText.slice(0, newText.length - tagPartial.length - 1)))
          return [...tagUse.entries()]
            .map(([tag]) => tag)
            .filter(tag => tag.startsWith(tagPartial) && tag !== tagPartial && !used.has(tag))
            // Most-used first, then alphabetical — the same order as the chips.
            .sort((a, b) => tagUse.get(b)! - tagUse.get(a)! || a.localeCompare(b))
            .slice(0, 6)
        })()
      : []

  // The two inline sources are mutually exclusive: a tag being typed takes the
  // dropdown, otherwise past task titles do. Both share the highlight and the
  // keyboard handling below, so only one list is ever open.
  const suggestMode: 'tag' | 'task' | null =
    tagCompletions.length > 0 ? 'tag' : taskSuggestions.length > 0 ? 'task' : null
  const suggestItems = suggestMode === 'tag' ? tagCompletions : suggestMode === 'task' ? taskSuggestions : []
  const showSuggestions = addFocused && !suggestDismissed && suggestItems.length > 0
  // The highlighted row, clamped to what's actually shown so a shrinking list
  // never points past its end.
  const activeSuggest = suggestIndex >= 0 && suggestIndex < suggestItems.length ? suggestIndex : -1

  // Drop a picked suggestion into the box (with a trailing space to keep typing)
  // rather than adding it outright, so any time or estimate can still be tacked
  // on and the quick-add preview confirms it before it's committed.
  const applyTaskSuggestion = (text: string) => {
    setNewText(`${text} `)
    setSuggestIndex(-1)
    setSuggestDismissed(true)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      const end = el.value.length
      el.setSelectionRange(end, end)
    })
  }

  // Swap the "#partial" being typed for a chosen tag, with a trailing space so
  // typing continues cleanly — the text before the token is left untouched, so
  // it completes a tag anywhere in the line, not just a lone one.
  const applyTagCompletion = (tag: string) => {
    const base = newText.slice(0, newText.length - (tagPartial ?? '').length - 1)
    setNewText(`${base}#${tag} `)
    setSuggestIndex(-1)
    setSuggestDismissed(true)
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      const end = el.value.length
      el.setSelectionRange(end, end)
    })
  }

  // Ctrl on Windows/Linux, ⌘ on Apple — shown on the palette opener. Read once
  // on the client; the opener only renders after mount, so it's never on the
  // server's HTML.
  const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent)
  const modLabel = isMac ? '⌘K' : 'Ctrl K'

  // The command palette's entries, rebuilt from the live view so each one is
  // only offered when it makes sense (focus only with a queue, reminders only
  // for timed tasks, export only with something to export). Every command here
  // has an equivalent in the normal UI — the palette is an accelerator.
  const commands: Command[] = [
    {
      id: 'add',
      label: 'Add a task',
      hint: 'n',
      keywords: 'new create',
      icon: <PlusIcon className="h-4 w-4" />,
      run: () => {
        setFocusMode(false)
        setTimeout(() => inputRef.current?.focus(), 60)
      },
    },
    ...(inFocus
      ? [{ id: 'focus-exit', label: 'Exit focus mode', keywords: 'focus', icon: <TargetIcon className="h-4 w-4" />, run: () => setFocusMode(false) }]
      : focusQueue.length > 0
        ? [{ id: 'focus-enter', label: 'Enter focus mode', hint: 'one at a time', keywords: 'focus concentrate single', icon: <TargetIcon className="h-4 w-4" />, run: () => { setSelectedId(null); setFocusStartId(null); setFocusMode(true) } }]
        : []),
    {
      id: 'calendar-import',
      label: 'Add events from a calendar file',
      hint: '.ics',
      keywords: 'calendar ics import meetings events invite google outlook apple ical schedule appointments',
      icon: <CalendarInIcon className="h-4 w-4" />,
      run: openCalendarFile,
    },
    ...(!inFocus && selectable.length > 0
      ? [{
          id: 'select',
          label: selectMode ? 'Stop selecting tasks' : 'Select tasks',
          hint: 'act on several at once',
          keywords: 'select multiple bulk batch several many choose pick',
          icon: <SelectIcon className="h-4 w-4" />,
          run: () => (selectMode ? stopSelecting() : startSelecting()),
        }]
      : []),
    ...(carryovers.length > 0
      ? [{
          id: 'carryovers',
          label: `Bring ${carryovers.length} carried-over ${carryovers.length === 1 ? 'task' : 'tasks'} to today`,
          keywords: 'carryover yesterday move backlog do today',
          icon: <DownToTodayIcon className="h-4 w-4" />,
          run: bringCarryoversToToday,
        }, {
          id: 'sort-carryovers',
          label: `Sort out ${carryovers.length} carried-over ${carryovers.length === 1 ? 'task' : 'tasks'}`,
          hint: 'one at a time',
          keywords: 'carryover yesterday triage review backlog decide clean up overdue leftover',
          icon: <SortOutIcon className="h-4 w-4" />,
          run: () => openSort(),
        }]
      : []),
    ...(catchUp
      ? [{
          id: 'shift-later',
          label: shiftLabel,
          keywords: 'running late behind shift push delay catch up reschedule later timed schedule',
          icon: <ShiftLaterIcon className="h-4 w-4" />,
          run: shiftRestLater,
        }]
      : []),
    ...(canFit
      ? [{
          id: 'fit-day',
          label: fitLabel,
          hint: `before ${formatTime(fitEndMin, hour12)}`,
          keywords: 'schedule time block plan my day free time gaps slots auto arrange untimed fit',
          icon: <FitDayIcon className="h-4 w-4" />,
          run: fitRestIntoDay,
        }]
      : []),
    ...(movableToTomorrow > 0
      ? [{
          id: 'move-tomorrow',
          label: `Move ${movableToTomorrow} unfinished ${movableToTomorrow === 1 ? 'task' : 'tasks'} to tomorrow`,
          keywords: 'tomorrow postpone defer reschedule remaining leftover wrap up end of day',
          icon: <ToTomorrowIcon className="h-4 w-4" />,
          run: moveRemainingToTomorrow,
        }]
      : []),
    ...(reminders.supported && timedActive.length > 0
      ? [{
          id: 'reminders',
          label: reminders.enabled ? 'Turn reminders off' : 'Turn reminders on',
          keywords: 'notify notification alert bell',
          icon: reminders.enabled ? <BellIcon className="h-4 w-4" /> : <BellSlashIcon className="h-4 w-4" />,
          run: reminders.toggle,
        }]
      : []),
    {
      id: 'theme-light',
      label: 'Use light theme',
      hint: theme === 'light' ? 'Active' : undefined,
      keywords: 'theme appearance color mode',
      icon: <SunIcon className="h-4 w-4" />,
      run: () => themeStore.set('light'),
    },
    {
      id: 'theme-system',
      label: 'Match system theme',
      hint: theme === 'system' ? 'Active' : undefined,
      keywords: 'theme appearance auto mode',
      icon: <MonitorIcon className="h-4 w-4" />,
      run: () => themeStore.set('system'),
    },
    {
      id: 'theme-dark',
      label: 'Use dark theme',
      hint: theme === 'dark' ? 'Active' : undefined,
      keywords: 'theme appearance night mode',
      icon: <MoonIcon className="h-4 w-4" />,
      run: () => themeStore.set('dark'),
    },
    {
      id: 'time-format',
      label: hour12 ? 'Use 24-hour time' : 'Use 12-hour time',
      hint: hour12 ? '14:30' : '2:30 PM',
      keywords: 'time format clock 24 hour military twelve twenty-four am pm',
      icon: (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      run: () => timeFormatStore.set(hour12 ? '24' : '12'),
    },
    {
      id: 'week-start',
      label: weekStart === 1 ? 'Start the week on Sunday' : 'Start the week on Monday',
      keywords: 'week start first day monday sunday calendar month review',
      icon: <CalendarDaysIcon className="h-4 w-4" />,
      run: () => weekStartStore.set(weekStart === 1 ? 0 : 1),
    },
    ...(todayTasks.length > 0
      ? [{ id: 'copy-plan', label: 'Copy today’s plan', keywords: 'clipboard share text list', icon: <ClipboardIcon className="h-4 w-4" />, run: () => copyTodayPlan([...todayActive, ...todayDone]) }]
      : []),
    ...(todayTasks.length > 0 || hasPastDone
      ? [{ id: 'copy-standup', label: 'Copy standup update', keywords: 'clipboard share standup yesterday today scrum status update team slack', icon: <ChatBubblesIcon className="h-4 w-4" />, run: copyStandup }]
      : []),
    ...(todayTasks.length > 0
      ? [{ id: 'print-plan', label: 'Print today’s plan', keywords: 'printer paper sheet checklist hardcopy pin up', icon: <PrinterIcon className="h-4 w-4" />, run: printTodayPlan }]
      : []),
    ...(timedActive.length > 0
      ? [{ id: 'calendar-export', label: 'Add today’s schedule to calendar', keywords: 'ics calendar export event google apple outlook download reminder alarm subscribe', icon: <CalendarPlusIcon className="h-4 w-4" />, run: downloadTodayCalendar }]
      : []),
    ...(tasks.length > 0
      ? [{ id: 'export', label: 'Export a backup', keywords: 'download save data json', icon: <DownloadIcon className="h-4 w-4" />, run: exportBackup }]
      : []),
    { id: 'lists', label: 'Quick lists', keywords: 'lists templates checklist set batch reuse group collection saved add several', icon: <ListsIcon className="h-4 w-4" />, run: openQuickLists },
    ...lists.map(list => ({
      id: `list-${list.id}`,
      label: `Add “${list.name}” to today`,
      hint: `${list.items.length} ${list.items.length === 1 ? 'task' : 'tasks'}`,
      keywords: `list quick add ${list.name}`,
      icon: <ListsIcon className="h-4 w-4" />,
      run: () => applyList(list.items),
    })),
    { id: 'shortcuts', label: 'Keyboard shortcuts', hint: '?', keywords: 'keys help hotkeys cheatsheet', icon: <ShortcutsIcon className="h-4 w-4" />, run: openShortcutsHelp },
    { id: 'week', label: 'Plan the week ahead', keywords: 'week upcoming plan ahead schedule seven days', icon: <CalendarDaysIcon className="h-4 w-4" />, run: () => router.push('/week') },
    { id: 'month', label: 'Open the month ahead', keywords: 'month calendar ahead schedule deadlines grid overview', icon: <CalendarMonthIcon className="h-4 w-4" />, run: () => router.push('/month') },
    ...(tasks.some(t => t.repeat)
      ? [{ id: 'routines', label: 'Open Routines', keywords: 'routine habit repeat streak recurring cadence rhythm', icon: <ScheduleIcon kind="repeat" className="h-4 w-4" />, run: () => router.push('/routines') }]
      : []),
    { id: 'deleted', label: 'Recently deleted', keywords: 'trash bin deleted removed restore recover undo bring back lost', icon: <TrashIcon className="h-4 w-4" />, run: () => router.push('/deleted') },
    { id: 'history', label: 'Open History', keywords: 'past done completed calendar activity', icon: <HistoryIcon className="h-4 w-4" />, run: () => router.push('/history') },
    { id: 'review', label: 'Review the week', keywords: 'weekly review reflect recap summary last week routines look back', icon: <ChartBarIcon className="h-4 w-4" />, run: () => router.push('/review') },
    { id: 'changelog', label: 'What’s new', keywords: 'changelog updates releases day', icon: <SparkIcon className="h-4 w-4" />, run: () => router.push('/changelog') },
  ]

  if (!mounted) {
    return (
      <div className="py-14 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-600 dark:border-t-zinc-300 rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <>
    <Confetti active={showConfetti} />
    <CommandPalette commands={commands} tasks={taskResults} />
    <ShortcutsHelp />
    <input
      ref={calInputRef}
      type="file"
      accept=".ics,text/calendar"
      className="hidden"
      onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) readCalendarFile(file)
      }}
    />
    {calFile && (
      <CalendarImport
        fileName={calFile.name}
        text={calFile.text}
        existingKeys={calendarKeys}
        onAdd={addCalendarEvents}
        onClose={() => setCalFile(null)}
      />
    )}
    {sortIds && (
      <CarryoverSort ids={sortIds} tasks={tasks} onApply={applySort} onRestore={restoreSorted} onClose={() => setSortIds(null)} />
    )}
    <QuickLists onApply={applyList} todayTexts={todayActive.map(t => t.text)} />

    {/* Selection mode's action bar, and the toast that follows a bulk action
        with the way back. Both share the bottom-center home; the others stand
        aside while either is up. */}
    {selectMode && (
      <SelectionBar
        count={pickedTasks.length}
        visible={selectable.length}
        movable={pickedMovable.length}
        allDone={pickedAllDone}
        minDate={today}
        onSelectAll={selectAll}
        onClearAll={() => setPicked(new Set())}
        onDone={bulkDone}
        onTomorrow={() => bulkMoveTo(tomorrowStr())}
        onPickDate={bulkMoveTo}
        onSomeday={bulkSomeday}
        onDelete={bulkDelete}
        onClose={stopSelecting}
      />
    )}
    {bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-1.5 pl-4 pr-1.5 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          <span className="min-w-0 truncate text-xs font-medium text-white dark:text-zinc-900">{bulk.summary}</span>
          <button
            onClick={undoBulk}
            title="Undo (Ctrl+Z)"
            className="flex-shrink-0 rounded-full bg-white/15 dark:bg-zinc-900/10 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-white/25 dark:hover:bg-zinc-900/20 transition-colors"
          >
            Undo
          </button>
        </div>
      </div>
    )}

    {/* Undo toast — a deleted task's way back, for the few seconds it exists.
        Fixed above the bottom edge (safe-area aware for the installed app) and
        announced politely to screen readers via role="status". */}
    {deleted.length > 0 && !bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-1.5 pl-4 pr-1.5 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          <span className="min-w-0 truncate text-xs text-zinc-400 dark:text-zinc-500">
            Deleted{' '}
            <span className="font-medium text-white dark:text-zinc-900">
              “{deleted[deleted.length - 1].task.text}”
            </span>
          </span>
          <button
            onClick={undoDelete}
            title="Undo delete (Ctrl+Z)"
            className="flex-shrink-0 rounded-full bg-white/15 dark:bg-zinc-900/10 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-white/25 dark:hover:bg-zinc-900/20 transition-colors"
          >
            Undo
          </button>
        </div>
      </div>
    )}

    {/* Copy confirmation — a brief note that today's plan reached the clipboard
        (or that the browser wouldn't allow it). Same bottom-center home as the
        undo toast; deleting and copying rarely coincide. */}
    {copied && deleted.length === 0 && !bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="flex items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-2 pl-3.5 pr-4 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          {copied.ok ? (
            <svg className="w-4 h-4 flex-shrink-0 text-emerald-400 dark:text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          ) : (
            <svg className="w-4 h-4 flex-shrink-0 text-amber-400 dark:text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          )}
          <span className="text-xs font-medium text-white dark:text-zinc-900">
            {copied.ok ? (copied.what === 'standup' ? 'Copied standup update' : 'Copied today’s plan') : 'Couldn’t copy — try again'}
          </span>
        </div>
      </div>
    )}

    {/* Quick-list confirmation — a brief note that a saved list's tasks landed
        on the day. Shares the bottom-center home; held back while an undo or a
        copy toast is up, since those are more time-sensitive. */}
    {/* Move confirmation — a swiped task or a bulk move — with the way back.
        Same home as the others; a delete's undo takes precedence while both
        are live. */}
    {moved && deleted.length === 0 && !copied && !edited && !bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-1.5 pl-4 pr-1.5 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          <span className="min-w-0 truncate text-xs text-zinc-400 dark:text-zinc-500">
            {moved.toEstimate != null ? 'Set' : 'Moved'}{' '}
            <span className="font-medium text-white dark:text-zinc-900">
              {moved.text !== undefined
                ? `“${stripTags(moved.text)}”`
                : `${moved.items.length} ${moved.items.length === 1 ? 'task' : 'tasks'}`}
            </span>
            {' '}to {moved.toEstimate != null && moved.toTime != null
              ? formatTimeRange(moved.toTime, moved.toEstimate, hour12)
              : moved.toTime != null ? formatTime(moved.toTime, hour12) : moved.to}
          </span>
          <button
            onClick={undoMove}
            title={moved.toEstimate != null ? 'Undo (Ctrl+Z)' : 'Undo move (Ctrl+Z)'}
            className="flex-shrink-0 rounded-full bg-white/15 dark:bg-zinc-900/10 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-white/25 dark:hover:bg-zinc-900/20 transition-colors"
          >
            Undo
          </button>
        </div>
      </div>
    )}

    {/* Edit confirmation — a title edit that also set a time, day, length,
        deadline, or star — with the way back. Shares the bottom-center home. */}
    {edited && deleted.length === 0 && !copied && !bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-1.5 pl-4 pr-1.5 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          <span className="min-w-0 truncate text-xs text-zinc-400 dark:text-zinc-500">
            Set{' '}
            <span className="font-medium text-white dark:text-zinc-900">“{stripTags(edited.text)}”</span>
            {' '}to{' '}
            <span className="font-medium text-white dark:text-zinc-900">{edited.summary}</span>
          </span>
          <button
            onClick={undoEdit}
            title="Undo edit (Ctrl+Z)"
            className="flex-shrink-0 rounded-full bg-white/15 dark:bg-zinc-900/10 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-white/25 dark:hover:bg-zinc-900/20 transition-colors"
          >
            Undo
          </button>
        </div>
      </div>
    )}

    {listAdded !== null && deleted.length === 0 && !copied && !moved && !edited && !bulk && !selectMode && (
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4">
        <div
          role="status"
          className="flex items-center gap-2 rounded-full bg-zinc-900 dark:bg-white py-2 pl-3.5 pr-4 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 animate-[toast-in_150ms_ease-out]"
        >
          <svg className="w-4 h-4 flex-shrink-0 text-emerald-400 dark:text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          <span className="text-xs font-medium text-white dark:text-zinc-900">
            Added {listAdded} {listAdded === 1 ? 'task' : 'tasks'}
          </span>
        </div>
      </div>
    )}

    {/* Floating Add — shown while the add box is off-screen, so a new task is
        one tap away from anywhere on a long day. Focuses the box first (inside
        the tap, so a phone raises its keyboard) and then scrolls it into view.
        Steps aside for the bottom toasts and while a field is being typed in. */}
    {(() => {
      const show = !!addRowEl && addOffscreen && !scrollTucked && !typing && deleted.length === 0 && !copied && !moved && !edited && listAdded === null && !bulk && !selectMode
      return (
        <button
          type="button"
          inert={!show}
          aria-hidden={!show}
          onClick={() => {
            const el = inputRef.current
            if (!el) return
            el.focus({ preventScroll: true })
            el.scrollIntoView({ block: 'center', behavior: 'smooth' })
          }}
          className={`fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 flex items-center gap-1.5 rounded-full bg-zinc-900 dark:bg-white py-3 pl-3.5 pr-4.5 text-sm font-semibold text-white dark:text-zinc-900 shadow-lg shadow-zinc-900/20 dark:shadow-black/40 transition-[opacity,transform] duration-200 ease-out hover:bg-zinc-800 dark:hover:bg-zinc-200 active:scale-95 sm:right-6 sm:bottom-6 ${show ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-2'}`}
        >
          <svg aria-hidden="true" className="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add task
        </button>
      )
    })()}

    <div className="space-y-2.5">
      {/* Tag bar — every tag in play, each a one-tap filter with its count, so a
          context is reachable without hunting for a task that wears it. The
          primary way to slice the day (and switch or clear the slice) once two
          or more tags exist; held back in focus mode, where a single task is the
          whole view. */}
      {!inFocus && (
        <TagBar
          tags={tagList}
          activeTag={activeTag}
          totalCount={universe.length}
          onSelect={setActiveTag}
        />
      )}

      {/* The older, single-tag filter indicator — its clear button still carries
          the cases the tag bar leaves: a lone tag (the bar needs two to switch
          between), and focus mode (where the bar is hidden). Shows the tag, the
          match count, and a way out (the button, or Esc). */}
      {activeTag && (inFocus || tagList.length < 2) && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex-shrink-0 text-xs text-zinc-400">Filtered by</span>
            <span className={`flex-shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${resolveTagClasses(activeTag, tagColors)}`}>
              #{activeTag}
            </span>
            <span className="flex-shrink-0 text-xs tabular-nums text-zinc-400">
              {filterCount} {filterCount === 1 ? 'task' : 'tasks'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            title="Clear filter (Esc)"
            className="flex flex-shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
            Clear
          </button>
        </div>
      )}

      {/* Today's focus — one line to name the thing that matters most today,
          pinned above the list and glanced at all day. Forward-looking, the
          counterpart to the retrospective day note at the bottom; stored under
          its own key, so it never touches task data. Held back in focus mode,
          where a single task is already the whole view. */}
      {/* Opened from a "Send to a device" link: offer to add what it carries. */}
      <TransferPrompt tasks={tasks} onImport={importTasks} />

      {!inFocus && <DayFocus key={`focus-${restoreKey}`} />}

      {/* Today header */}
      <div className="flex items-end justify-between px-1 pt-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{greeting()}</h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="whitespace-nowrap text-xs text-zinc-400">{formatDate()}</p>
            {/* A quiet, always-on read on momentum — the day-in-a-row streak the
                recap only shows once everything's checked off. Only a real run
                (2+) earns the flame, so it encourages rather than nags, and it
                links through to History where the streak's calendar lives. */}
            {streak >= 2 && (
              <Link
                href="/history"
                title={`${streak}-day streak — you’ve finished a task ${streak} days in a row. Keep it going today.`}
                className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400 tabular-nums transition-colors hover:bg-amber-100 dark:hover:bg-amber-900/50"
              >
                <FlameIcon className="h-3 w-3 flex-shrink-0" />
                {streak}-day streak
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-3">
          {!inFocus && focusQueue.length > 0 && (
            <button
              onClick={() => { setSelectedId(null); setFocusStartId(null); setFocusMode(true) }}
              className="flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
              title="Focus on one task at a time"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              Focus
            </button>
          )}
          {todayTasks.length > 0 && (
            <p className="whitespace-nowrap text-xs text-zinc-400 tabular-nums">
              <span className="text-base font-bold text-zinc-900 dark:text-white">{doneCount}</span>
              /{todayTasks.length} done
            </p>
          )}
          {/* The day's less frequent actions, gathered behind one button and
              named in full: copy, print, add to a calendar, reminders. One
              target that works the same by mouse, touch, or keyboard, in place
              of a row of small icons that only explained themselves on hover. */}
          {!inFocus && todayTasks.length > 0 && <DayMenu items={dayMenuItems} />}
        </div>
      </div>

      {todayTasks.length > 0 && (
        <div className="h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${allDone ? 'bg-emerald-500' : 'bg-zinc-500 dark:bg-zinc-400'}`}
            style={{ width: `${(doneCount / todayTasks.length) * 100}%` }}
          />
        </div>
      )}

      {/* If the browser is blocking notifications, say so plainly instead of
          leaving the bell looking broken — the fix lives in site settings. */}
      {reminders.blocked && !inFocus && (
        <p className="px-1 text-xs text-amber-600 dark:text-amber-500">
          Notifications are blocked for this site. Allow them in your browser to get reminders.
        </p>
      )}

      {/* How early a reminder fires — a head start to wrap up or get ready, not
          just a nudge as the moment lands. Only shown while reminders are on and
          there's a timed task to remind about, so it never adds noise otherwise. */}
      {reminders.enabled && !inFocus && timedActive.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <BellIcon className="w-3.5 h-3.5 flex-shrink-0" />
            Remind me
          </span>
          <div className="inline-flex rounded-full bg-zinc-100 dark:bg-zinc-800/80 p-0.5 font-medium">
            {LEAD_OPTIONS.map(min => (
              <button
                key={min}
                onClick={() => reminders.setLead(min)}
                aria-pressed={reminders.leadMin === min}
                title={min === 0 ? 'Remind me as the task begins' : `Remind me ${min} minutes before the task begins`}
                className={`rounded-full px-2 py-0.5 tabular-nums transition-colors ${
                  reminders.leadMin === min
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                }`}
              >
                {min === 0 ? 'at the time' : `${min} min early`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Time on your plate today — a quiet, honest read on how full the day is.
          Stays hidden until at least one task carries an estimate. */}
      {plannedMin > 0 && !inFocus && (
        <p className="flex items-center gap-1.5 px-1 text-xs text-zinc-400">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="tabular-nums">
            About <span className="font-medium text-zinc-500 dark:text-zinc-300">{formatDuration(plannedMin)}</span> planned today
            {doneMin > 0 && <> · {formatDuration(doneMin)} done</>}
            {focusedTodaySec >= 60 && (
              <span title="Time actually spent in Focus mode today, across all tasks">
                {' '}· <span className="font-medium text-zinc-500 dark:text-zinc-300">{formatFocus(focusedTodaySec)}</span> focused
              </span>
            )}
            {projectedFinish !== null && (
              <span title="Roughly when you’d wrap up: timed tasks keep their times, and the rest fills the free time around them from now">
                {projectedFinish < 1440 ? (
                  <> · finish around <span className="font-medium text-zinc-500 dark:text-zinc-300">{formatTime(projectedFinish, hour12)}</span></>
                ) : (
                  <> · runs past midnight</>
                )}
              </span>
            )}
          </span>
        </p>
      )}

      {/* Where that planned time goes — the "about Xh planned" figure broken
          down by tag into one slim stacked bar. Shown only when it adds signal
          (two or more tag buckets carry time); quiet otherwise. */}
      {plannedMin > 0 && !inFocus && <DaySpread tasks={todayTasks} />}

      {/* A wrap-up time for today — set the hour the day should wind down and a
          quiet line reads the plan against it: how long is left, and (once tasks
          carry estimates) whether the still-to-do work fits or runs over. Held
          out of focus mode, and once the day's fully done the recap takes over. */}
      {!inFocus && !allDone && (
        <DayTarget key={`target-${restoreKey}`} nowMin={nowMin} finishMin={projectedFinish} hasWork={remaining > 0} />
      )}

      {/* The day at a glance — a spatial companion to the agenda list below.
          Timed blocks in proportion, the gaps between them left as free time,
          and a live "now" marker; a tap jumps to the block's task. Held back in
          focus mode and until there are two timed tasks to make a shape. */}
      {!inFocus && timelineTasks.length >= 2 && (
        <DayTimeline
          tasks={timelineTasks.map(t => ({
            id: t.id,
            text: t.text,
            timeMin: t.timeMin!,
            estimateMin: t.estimateMin,
            done: t.done,
            priority: t.priority,
          }))}
          nowMin={nowMin}
          onSelect={revealTask}
          onPlan={planAt}
          onMove={moveToTime}
          onResize={resizeTask}
        />
      )}

      {/* Time-block the rest: once the day has a timed task, untimed ones can be
          slotted into the free time around it in one tap (also in the More menu). */}
      {!inFocus && canFit && timedActive.length > 0 && (
        <div className="-mt-1 flex justify-end px-1">
          <button
            type="button"
            onClick={fitRestIntoDay}
            title={`Give untimed tasks a start time in today’s free time, before ${formatTime(fitEndMin, hour12)}. Tasks without an estimate get ${FIT_DEFAULT_MIN}m.`}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <FitDayIcon className="h-3.5 w-3.5" />
            {fitLabel}
          </button>
        </div>
      )}

      {/* Focus mode — one task, front and center, the rest tucked away */}
      {inFocus && (
        <div className="space-y-3 pt-1">
          {/* While the focus card floats in its own window, the page keeps a
              short note in its place and a way to bring it back. */}
          {floating.win && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 px-6 py-10 text-center">
              <PopOutIcon className="h-5 w-5 text-zinc-400" />
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                <span className="font-medium text-zinc-900 dark:text-white">{stripTags(focusTask.text)}</span> is open in a floating window.
              </p>
              <button
                type="button"
                onClick={floating.close}
                className="rounded-full border border-zinc-200 dark:border-zinc-700 px-4 py-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Bring it back
              </button>
            </div>
          )}
          <MovablePortal target={floating.win}>
          <div className="space-y-3">
          <div className={`relative rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center ${floating.win ? 'px-4 py-6' : 'px-6 py-12'}`}>
            {/* Float this card above other apps, so the task and its timer stay
                in view while you work elsewhere. Only where the browser can. */}
            {floating.supported && !floating.win && (
              <button
                type="button"
                onClick={floating.open}
                title="Keep this task on top of other windows"
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
              >
                <PopOutIcon className="h-3.5 w-3.5" />
                Pop out
              </button>
            )}
            <button
              onClick={() => {
                toggleTask(focusTask.id)
                // Finishing the last task drops you back to the normal view —
                // and its all-done celebration — instead of an empty panel.
                if (focusQueue.length === 1) setFocusMode(false)
              }}
              aria-label="Mark complete"
              className={`group mx-auto flex items-center justify-center rounded-full border-2 border-zinc-300 dark:border-zinc-600 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors ${floating.win ? 'mb-4 h-11 w-11' : 'mb-6 h-14 w-14'}`}
            >
              <svg className="w-6 h-6 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </button>
            {focusTask.priority && (
              <p className="mb-1 flex items-center justify-center gap-1 text-xs font-semibold text-amber-500">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                </svg>
                Important
              </p>
            )}
            {focusTask.timeMin != null && (
              <p className="mb-1 text-xs font-semibold tabular-nums text-zinc-400">
                {focusTask.estimateMin ? formatTimeRange(focusTask.timeMin, focusTask.estimateMin, hour12) : formatTime(focusTask.timeMin, hour12)}
              </p>
            )}
            <p className="text-lg font-medium text-zinc-900 dark:text-white break-words">{stripTags(focusTask.text)}</p>
            {focusTask.note && (
              <NoteText text={focusTask.note} className="mt-3 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400 whitespace-pre-wrap break-words" />
            )}
            {/* The task's steps, checkable in place — so a multi-step task is
                worked through here rather than by leaving focus for the list. */}
            {focusTask.subtasks && focusTask.subtasks.length > 0 && (
              <FocusSteps
                subtasks={stepsOn(focusTask)}
                onChange={next => setSubtasks(focusTask.id, next)}
              />
            )}
            {/* A focus session timer — work this task in a block of time. Keyed to
                the task so switching focus starts a fresh session. */}
            <FocusTimer
              key={focusTask.id}
              estimateMin={focusTask.estimateMin}
              focusedSec={focusSeconds(focusLog, focusTask.id)}
              onElapsed={delta => logFocus(focusTask.id, delta)}
              compact={!!floating.win}
            />
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-400">
            <span className="tabular-nums">
              {focusRemaining === 0 ? 'Last one' : `${focusRemaining} more after this`}
            </span>
            <span aria-hidden="true">·</span>
            <button
              onClick={() => setFocusMode(false)}
              className="font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Exit focus
            </button>
            {!floating.win && (
              <kbd className="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 font-mono text-[10px] border border-zinc-200 dark:border-zinc-700">Esc</kbd>
            )}
          </div>
          </div>
          </MovablePortal>
        </div>
      )}

      {!inFocus && (<>
      {/* Deadlines about to slip — surfaced above the day's list so a task due
          today or tomorrow (or already overdue) that's parked elsewhere doesn't
          hide until it's too late. Held back while a tag filter shows a slice,
          matching the rest of the full-day state below. */}
      {!activeTag && <ComingDue items={comingDue} />}

      {/* Day complete — the app's whole premise, a day finished. A warm recap of
          what it held (tasks done, time planned, the running streak) with the
          natural next step, plan tomorrow. Held back while a tag filter is
          showing only a slice, since the recap reads the full day. */}
      {allDone && !activeTag && (
        <DayComplete
          doneCount={doneCount}
          doneMin={doneMin}
          streak={activityStreak(tasks)}
          onPlanTomorrow={() => {
            setAddFor('tomorrow')
            inputRef.current?.focus()
            inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
          }}
        />
      )}

      {/* Carried over from past days — grouped by the day each was meant for so
          its age reads honestly at a glance (a task from last week no longer
          hides under "yesterday"). Newest day first, mirroring the upcoming
          section. A visible "Bring all to today" surfaces the bulk move that
          used to live only in the command palette, shown once there's more than
          one waiting. */}
      {vCarryovers.length > 0 && (
        <div className="space-y-2.5">
          {carryoverDays.map((group, i) => (
            <div key={group.date} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1 pt-2">
                <p className="text-xs font-medium text-zinc-400">{formatPastDayLabel(group.date)}</p>
                {i === 0 && !activeTag && carryovers.length >= 2 && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openSort()}
                      title="Decide on each carried-over task, one at a time"
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    >
                      <SortOutIcon className="h-3.5 w-3.5" />
                      Sort out
                    </button>
                    <button
                      type="button"
                      onClick={bringCarryoversToToday}
                      title="Move every carried-over task into today"
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    >
                      <DownToTodayIcon className="h-3.5 w-3.5" />
                      Bring all to today
                    </button>
                  </div>
                )}
              </div>
              {group.items.map(task => (
                pickable(task, <TaskItem
                  key={task.id}
                  task={task}
                  carryover
                  checkable
                  focusedSec={focusSeconds(focusLog, task.id)}
                  highlight={task.id === revealId}
                  onFilterTag={setActiveTag}
                  activeTag={activeTag}
                  onToggle={toggleTask}
                  onCount={countTask}
                  onDelete={deleteTask}
                  onDoToday={doToday}
                  onSchedule={scheduleTask}
                  onTomorrow={moveToTomorrow}
                  onSnooze={snoozeTask}
                  onSetDue={setDueDate}
                  onEdit={editTask}
                  onEditNote={editNote}
                  onSetEstimate={setEstimate}
                  onSetTime={setTime}
                  onSetPriority={setPriority}
                  onSetSubtasks={setSubtasks}
                  onSetSomeday={setSomeday}
                  onSetWaiting={setWaiting}
                  onDuplicate={duplicateTask}
                  onFocus={startFocusOn}
                />)
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Filtered to nothing — a task-less tag (everything under it is hidden,
          or it no longer exists). Say so plainly, with the way out. */}
      {activeTag && filterCount === 0 && (
        <div className="text-center py-14">
          <p className="text-zinc-600 dark:text-zinc-300 font-medium">
            No tasks tagged <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-sm ${resolveTagClasses(activeTag, tagColors)}`}>#{activeTag}</span>
          </p>
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className="mt-3 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Empty state — the real, unfiltered "nothing here yet" (the filtered
          empty state above covers the tag case). */}
      {!activeTag && todayTasks.length === 0 && carryovers.length === 0 && (
        <div className="text-center py-14">
          <svg className="w-10 h-10 mx-auto mb-3 text-zinc-300 dark:text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <p className="text-zinc-600 dark:text-zinc-300 font-medium">What matters today?</p>
          <p className="text-zinc-400 text-sm mt-1">
            Add your first task below — end with{' '}
            <span className="text-zinc-500 dark:text-zinc-300">“tomorrow”</span> or{' '}
            <span className="text-zinc-500 dark:text-zinc-300">“every day”</span> to schedule it,
            or add a <span className="text-zinc-500 dark:text-zinc-300">#tag</span> to group it.
          </p>
          <button
            type="button"
            onClick={openCalendarFile}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <CalendarInIcon className="h-4 w-4" />
            Add events from a calendar file
          </button>
        </div>
      )}

      {/* Today's tasks — still-to-do first, finished ones sink below. The live
          "now" line is dropped in among the timed tasks at the current time. */}
      {(() => {
        const nodes = vTodayActive.map(task => {
          // Timed tasks are ordered by their time, so they aren't drag-reorderable;
          // untimed tasks keep the manual drag handle.
          const draggable = task.timeMin == null
          // The touch reorder actions mirror what drag and Shift+J/K already do,
          // so touch users aren't the only ones who can't reorder.
          const move = moveOptions(task.id)
          // A timed task's live status splits into three: "in 25m" before it
          // starts (nextUp), "40m left" while you're inside its block, and
          // "25m late" once its end has passed. A block ends at start + estimate;
          // a bare time (no estimate) has no "now" window and goes straight from
          // up-next to late at its moment, as before.
          const blockEnd = task.timeMin != null && task.estimateMin ? task.timeMin + task.estimateMin : null
          const inBlock = blockEnd != null && task.timeMin! <= nowMin && nowMin < blockEnd
          const nowLabel = inBlock ? formatTimeLeft(blockEnd! - nowMin) : undefined
          const overdueLabel =
            task.timeMin == null
              ? undefined
              : blockEnd != null
                ? nowMin >= blockEnd
                  ? formatOverdue(nowMin - blockEnd)
                  : undefined
                : task.timeMin < nowMin
                  ? formatOverdue(nowMin - task.timeMin)
                  : undefined
          return (
            pickable(task, <TaskItem
              key={task.id}
              task={task}
              selected={task.id === selectedId}
              highlight={task.id === revealId}
              onFilterTag={setActiveTag}
              activeTag={activeTag}
              upNextLabel={task.id === nextUp?.id ? formatStartsIn(task.timeMin! - nowMin) : undefined}
              nowLabel={nowLabel}
              overdueLabel={overdueLabel}
              focusedSec={focusSeconds(focusLog, task.id)}
              conflictLabel={conflictLabel(task.id)}
              onToggle={toggleTask}
              onCount={countTask}
              onDelete={deleteTask}
              onEdit={editTask}
              onEditNote={editNote}
              onSchedule={scheduleTask}
              onTomorrow={moveToTomorrow}
              onSnooze={snoozeTask}
              onSetDue={setDueDate}
              onSetRepeat={setRepeat}
              onSetRepeatUntil={setRepeatUntil}
              onSetEstimate={setEstimate}
              onSetTime={setTime}
              onSetPriority={setPriority}
              onSetSubtasks={setSubtasks}
              onSetSomeday={setSomeday}
              onSetWaiting={setWaiting}
              onDuplicate={duplicateTask}
              onFocus={startFocusOn}
              onSkip={skipRoutine}
              onMove={reorderSelected}
              canMoveUp={move.up}
              canMoveDown={move.down}
              onDragStart={draggable ? handleDragStart : undefined}
              onDragOver={draggable ? handleDragOver : undefined}
              onDrop={draggable ? handleDrop : undefined}
              onDragEnd={draggable ? handleDragEnd : undefined}
              isDragging={dragId === task.id}
              isDragOver={dragOverId === task.id}
            />)
          )
        })
        if (showNowLine) nodes.splice(startedCount, 0, <NowLine key="now-line" min={nowMin} free={freeSlot} />)
        // With carried-over groups above, today's own tasks get a heading too,
        // so they don't read as part of the last carried-over day.
        if (vCarryovers.length > 0 && nodes.length > 0) {
          nodes.unshift(
            <p key="today-heading" className="px-1 pt-2 text-xs font-medium text-zinc-400">Today</p>
          )
        }
        return nodes
      })()}
      {/* Wrap up the day — sweep the still-to-do tasks to tomorrow in one move,
          so what's left is planned as tomorrow's work rather than nagging as an
          overdue carryover. The bulk form of each row's "Move to tomorrow";
          shown once two or more are left (one is quick enough on its own), from
          the afternoon on, and held back while a tag filter is showing only a
          slice. */}
      {!activeTag && movableToTomorrow >= 2 && nowMin >= WRAP_UP_FROM_MIN && (
        <div className="flex justify-end px-1">
          <button
            type="button"
            onClick={moveRemainingToTomorrow}
            title="Move today’s unfinished tasks to tomorrow"
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
          >
            <ToTomorrowIcon className="h-3.5 w-3.5" />
            Move {movableToTomorrow} to tomorrow
          </button>
        </div>
      )}
      {/* Completed today — finished tasks, foldable into a tidy summary so a
          busy day keeps the remaining work up top. Collapsed or not, they still
          sit below what's left; the choice is remembered across visits. */}
      {vTodayDone.length > 0 && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setShowCompleted(v => !v)}
            aria-expanded={showCompleted}
            title={showCompleted ? 'Hide completed tasks' : 'Show completed tasks'}
            className="flex w-full items-center gap-1.5 px-1 pt-2 text-xs font-medium text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
          >
            <svg className="w-3.5 h-3.5 flex-shrink-0 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
            <span>Completed</span>
            <span className="tabular-nums text-zinc-300 dark:text-zinc-600">{vTodayDone.length}</span>
            <svg
              aria-hidden="true"
              className={`ml-auto w-4 h-4 flex-shrink-0 transition-transform duration-200 ${showCompleted ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          {showCompleted &&
            vTodayDone.map(task => (
              pickable(task, <TaskItem
                key={task.id}
                task={task}
                selected={task.id === selectedId}
                highlight={task.id === revealId}
                focusedSec={focusSeconds(focusLog, task.id)}
                onFilterTag={setActiveTag}
                activeTag={activeTag}
                onToggle={toggleTask}
                onCount={countTask}
                onDelete={deleteTask}
                onEdit={editTask}
                onEditNote={editNote}
                onSetRepeat={setRepeat}
                onSetRepeatUntil={setRepeatUntil}
              />)
            ))}
        </div>
      )}

      {/* A start time carried in from an open slot on the timeline — the next
          task lands here unless its own words say otherwise. Clearable, so a tap
          on the timeline is never a commitment. */}
      {presetTime != null && (
        <div className="flex items-center px-1 pt-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 py-0.5 pl-2 pr-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <svg className="h-3 w-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="tabular-nums">Planning at {formatTime(presetTime, hour12)}</span>
            <button
              type="button"
              onClick={() => setPresetTime(null)}
              aria-label="Clear the planned time"
              className="flex h-4 w-4 items-center justify-center rounded-full text-emerald-600/80 hover:bg-emerald-500/15 hover:text-emerald-700 dark:text-emerald-400/80 dark:hover:text-emerald-300"
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
        </div>
      )}

      {/* Add-in-context — while the day is filtered to a tag, a task added here
          joins that context automatically, so working inside #work doesn't mean
          retyping #work on every line. A quiet hint says so; the line's own tag
          still wins, so nothing is forced. Held out of a brain dump's preview
          (the count takes over) but the tag is still applied per line. */}
      {autoTag && addLineCount < 2 && (
        <div className="flex items-center px-1 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <svg aria-hidden="true" className="h-3.5 w-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
            </svg>
            <span>New tasks join</span>
            <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 font-medium ${resolveTagClasses(autoTag, tagColors)}`}>
              #{autoTag}
            </span>
          </span>
        </div>
      )}

      {/* Add task. A textarea, so a pasted list keeps its line breaks and
          Shift+Enter can stack several — each line becomes its own task. Plain
          Enter still adds (on every device), so the single-task flow is
          unchanged; it just grows to fit when there's more than one line. */}
      <div ref={setAddRowEl} className="flex items-start gap-2 pt-1">
        <textarea
          ref={inputRef}
          value={newText}
          rows={1}
          aria-label="Add a task"
          role="combobox"
          aria-expanded={showSuggestions}
          aria-controls={suggestMode === 'tag' ? 'tag-suggestions' : 'task-suggestions'}
          aria-autocomplete="list"
          aria-activedescendant={activeSuggest >= 0 ? `${suggestMode}-suggestion-${activeSuggest}` : undefined}
          onChange={e => { setNewText(e.target.value); setSuggestIndex(-1); setSuggestDismissed(false) }}
          onFocus={() => setAddFocused(true)}
          onBlur={() => setAddFocused(false)}
          onKeyDown={e => {
            // While the suggestion list is open, the arrow keys move the
            // highlight (wrapping around) instead of the text cursor.
            if (showSuggestions && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              e.preventDefault()
              const n = suggestItems.length
              setSuggestIndex(i =>
                e.key === 'ArrowDown' ? (i + 1 >= n ? 0 : i + 1) : (i - 1 < 0 ? n - 1 : i - 1)
              )
              return
            }
            // Tab completes a tag — the familiar autocomplete key — taking the
            // highlighted match, or the first when none is picked. Only in tag
            // mode, so Tab still moves focus normally the rest of the time.
            if (e.key === 'Tab' && !e.shiftKey && showSuggestions && suggestMode === 'tag') {
              e.preventDefault()
              applyTagCompletion(suggestItems[activeSuggest >= 0 ? activeSuggest : 0])
              return
            }
            // Cmd/Ctrl+Enter logs the line(s) straight into today as already
            // done — the keyboard accelerator for the "Log as done" button
            // below. Checked before plain Enter so the modifier wins.
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              logDone()
              return
            }
            // Plain Enter adds; Shift+Enter drops to a new line for the next task.
            // With a suggestion highlighted, Enter takes it into the box instead,
            // so the common type-and-add flow is unchanged when none is picked.
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (activeSuggest >= 0) {
                if (suggestMode === 'tag') applyTagCompletion(suggestItems[activeSuggest])
                else applyTaskSuggestion(suggestItems[activeSuggest])
              } else addTask()
              return
            }
            // Escape closes the suggestions first if they're open, then clears.
            if (e.key === 'Escape') {
              if (showSuggestions) { setSuggestDismissed(true); setSuggestIndex(-1) }
              else setNewText('')
            }
          }}
          placeholder={
            addFor === 'tomorrow'
              ? 'Add a task for tomorrow...'
              : addFor === 'someday'
                ? 'Add something for someday...'
                : 'Add a task for today...'
          }
          className="flex-1 resize-none overflow-hidden px-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 text-sm leading-6 focus:outline-none focus:ring-2 focus:ring-zinc-300 dark:focus:ring-zinc-600"
        />
        <button
          onClick={addTask}
          disabled={!newText.trim()}
          className="px-4 py-3 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-2xl text-sm font-medium hover:bg-zinc-700 dark:hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
        >
          Add
        </button>
      </div>

      {/* Log as already done — capture work that wasn't on the plan straight
          into today's finished list, so the done count, history, and streaks
          reflect what actually happened. Shown only once there's something to
          log; a real, tappable button, so it never hides behind a keystroke. */}
      {newText.trim() && (
        <div className="px-1">
          <button
            type="button"
            onClick={logDone}
            title={`Add ${addLineCount >= 2 ? 'these' : 'this'} straight to today's done list (${isMac ? '⌘' : 'Ctrl'}+Enter)`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            <svg className="h-3.5 w-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
            {addLineCount >= 2 ? `Log ${addItems.length} as already done` : 'Log as already done'}
          </button>
        </div>
      )}

      {/* Reuse a task — titles you've entered before, matched against what
          you're typing, so a task you add often is one tap to bring back instead
          of retyping it. A plain tap or Enter drops it into the box (it isn't
          added outright, so a time or estimate can still follow); the arrow keys
          move the highlight and Escape dismisses. Touch-friendly — the
          mousedown-preventDefault keeps the box focused so the list doesn't
          vanish from under the tap. */}
      {showSuggestions && suggestMode === 'task' && (
        <ul
          id="task-suggestions"
          role="listbox"
          aria-label="Tasks you've used before"
          className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm"
        >
          {taskSuggestions.map((text, i) => {
            // Split the title around the first match so the typed part reads a
            // shade stronger than the rest — the same highlight History uses.
            const at = text.toLowerCase().indexOf(suggestQueryLower)
            const before = text.slice(0, at)
            const match = text.slice(at, at + suggestQuery.length)
            const after = text.slice(at + suggestQuery.length)
            return (
              <li key={text} role="option" id={`task-suggestion-${i}`} aria-selected={i === activeSuggest}>
                <button
                  type="button"
                  onMouseDown={e => e.preventDefault()}
                  onMouseEnter={() => setSuggestIndex(i)}
                  onClick={() => applyTaskSuggestion(text)}
                  title={`Reuse “${stripTags(text)}”`}
                  className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors ${
                    i === activeSuggest
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <HistoryIcon className="h-3.5 w-3.5 flex-shrink-0 text-zinc-400" />
                  <span className="min-w-0 truncate">
                    {before}
                    <span className="font-medium text-zinc-900 dark:text-white">{match}</span>
                    {after}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {/* Complete a #tag — the tags you already use that match what's being
          typed, offered inline so a tag finishes in the flow of a sentence
          (Enter or Tab takes the highlighted one; a tap works too). The count
          reads how many tasks already wear it, a nudge toward the tag you mean
          rather than a fresh, near-duplicate one. Shares the highlight and keys
          with the task list above; the mousedown-preventDefault keeps the box
          focused so a tap doesn't close it first. */}
      {showSuggestions && suggestMode === 'tag' && (
        <ul
          id="tag-suggestions"
          role="listbox"
          aria-label="Matching tags"
          className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm"
        >
          {suggestItems.map((tag, i) => (
            <li key={tag} role="option" id={`tag-suggestion-${i}`} aria-selected={i === activeSuggest}>
              <button
                type="button"
                onMouseDown={e => e.preventDefault()}
                onMouseEnter={() => setSuggestIndex(i)}
                onClick={() => applyTagCompletion(tag)}
                title={`Add #${tag}`}
                className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors ${
                  i === activeSuggest
                    ? 'bg-zinc-100 dark:bg-zinc-800'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <span className={`inline-flex flex-shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${resolveTagClasses(tag, tagColors)}`}>
                  #{tag}
                </span>
                <span className="min-w-0 truncate text-xs tabular-nums text-zinc-400">
                  {tagUse.get(tag)} {tagUse.get(tag) === 1 ? 'task' : 'tasks'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Reuse a tag — the tags you already use, one tap to drop into the box.
          Only while composing a single line (a brain dump appends to the wrong
          line), and never on a first-ever task, since there's nothing to
          suggest yet. Held back while task suggestions are showing so the two
          don't stack. Kept touch-friendly: a plain tap, no hover needed. The
          mousedown-preventDefault keeps the box focused so the row doesn't
          vanish out from under the tap. */}
      {addFocused && !showSuggestions && addLineCount < 2 && tagSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <svg aria-hidden="true" className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
          </svg>
          {tagSuggestions.map(tag => (
            <button
              key={tag}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => addTagToDraft(tag)}
              title={`Add #${tag} to this task`}
              aria-label={`Add tag ${tag}`}
              className={`inline-flex items-center gap-0.5 rounded-full py-0.5 pl-1 pr-1.5 text-[10px] font-medium transition-[transform,opacity] duration-100 ease-out hover:opacity-80 active:scale-95 ${resolveTagClasses(tag, tagColors)}`}
            >
              <svg aria-hidden="true" className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Brain-dump preview: several lines add several tasks, so say how many
          rather than trying to preview each one's schedule. */}
      {addLineCount >= 2 && (
        <div className="flex items-center gap-1.5 px-1 text-[11px] text-zinc-400">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.008v.008H3.75V6.75zm0 5.25h.008v.008H3.75V12zm0 5.25h.008v.008H3.75v-.008z" />
          </svg>
          <span>
            Adds <span className="font-medium text-zinc-500 dark:text-zinc-300 tabular-nums">{addItems.length}</span> {addItems.length === 1 ? 'task' : 'tasks'}
            {addDoneCount > 0 && (
              <>, <span className="font-medium text-zinc-500 dark:text-zinc-300 tabular-nums">{addDoneCount}</span> already done</>
            )}
          </span>
        </div>
      )}

      {/* Quick-add preview: when the text names a schedule, show what will be
          created — the cleaned title and its day/recurrence — so the stripped
          phrase is never a surprise. */}
      {addLineCount < 2 && (parsed.schedule || parsed.estimateMin || parsed.timeMin != null || parsed.dueDate || parsed.priority || parsed.countTarget || previewTags.length > 0) && parsed.text && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-zinc-400"
        >
          {parsed.schedule ? (
            <ScheduleIcon kind={parsed.schedule.kind} className="w-3.5 h-3.5 flex-shrink-0" />
          ) : parsed.countTarget && !parsed.estimateMin && parsed.timeMin == null ? (
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 5.5v13M12 5.5v13M16.5 5.5v13M4.5 15.5l15-7" />
            </svg>
          ) : previewTags.length > 0 && !parsed.estimateMin && parsed.timeMin == null ? (
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 8.25h15m-16.5 7.5h15m-1.8-13.5-3.9 19.5m-2.1-19.5-3.9 19.5" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )}
          <span className="min-w-0 truncate text-zinc-500 dark:text-zinc-300">{stripTags(parsed.text)}</span>
          {parsed.schedule && (
            <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium text-zinc-500 dark:text-zinc-400">
              {parsed.schedule.label}
            </span>
          )}
          {parsed.dueDate && (
            <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium text-zinc-500 dark:text-zinc-400">
              {formatDueDated(parsed.dueDate)}
            </span>
          )}
          {/* A parsed time range fills both slots, so it previews as one window
              pill; a lone time or estimate keeps its own pill. */}
          {lineTimes ? (
            <>
              {lineTimes.map(t => (
                <span key={t} className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                  {formatTime(t, hour12)}
                </span>
              ))}
              {parsed.estimateMin && (
                <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium text-zinc-500 dark:text-zinc-400">
                  {formatDuration(parsed.estimateMin)} each
                </span>
              )}
              <span className="flex-shrink-0">
                {lineTimes.length} tasks
              </span>
            </>
          ) : parsed.timeMin != null && parsed.estimateMin && parsed.timeMin + parsed.estimateMin < 1440 ? (
            <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
              {formatTimeRange(parsed.timeMin, parsed.estimateMin, hour12)}
            </span>
          ) : (
            <>
              {parsed.timeMin != null && (
                <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                  {formatTime(parsed.timeMin, hour12)}
                </span>
              )}
              {parsed.estimateMin && (
                <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium text-zinc-500 dark:text-zinc-400">
                  {formatDuration(parsed.estimateMin)}
                </span>
              )}
            </>
          )}
          {parsed.priority && (
            <span className="flex-shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/50 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-400">
              <svg className="w-3 h-3 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.562.562 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
              </svg>
              Important
            </span>
          )}
          {parsed.countTarget && (
            <span className="flex-shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
              {formatCountTarget(parsed.countTarget)}
            </span>
          )}
          {previewTags.map(tag => (
            <TagChip key={tag} tag={tag} />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-y-2 px-1">
        <div className="inline-flex rounded-full bg-zinc-100 dark:bg-zinc-800/80 p-0.5 text-xs font-medium">
          {(['today', 'tomorrow', 'someday'] as const).map(when => (
            <button
              key={when}
              onClick={() => { setAddFor(when); if (when !== 'today') setPresetTime(null) }}
              aria-pressed={addFor === when}
              className={`px-2.5 py-1 rounded-full capitalize transition-colors ${
                addFor === when
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              {when}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={openQuickLists}
          title="Save a set of tasks and add it in one tap"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
        >
          <ListsIcon className="h-3.5 w-3.5" />
          <span>Lists</span>
        </button>
        <button
          type="button"
          onClick={openCommandPalette}
          title="Open the command menu"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
        >
          <CommandIcon className="h-3.5 w-3.5" />
          <span>Commands</span>
          <kbd className="pointer-coarse:hidden rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 font-mono text-[10px] px-1 py-0.5 border border-zinc-200 dark:border-zinc-700">
            {modLabel}
          </kbd>
        </button>
        </div>
      </div>

      {/* What the add box understands — a tappable reference to the trailing
          phrases quick-add reads (a day, a time, an estimate, a deadline, a
          repeat, a tag, a "!"), so the app's fastest path is discoverable
          rather than something you have to already know. */}
      <QuickAddTips />

      {/* Upcoming — what you've planned ahead, grouped by day and waiting
          quietly until each one turns into today. */}
      {/* Waiting on — tasks handed to someone else: a reply, a delivery, a
          decision. Out of today's list and counts, but in view every day with
          how long each has waited, so a follow-up isn't forgotten. Check one
          off when it lands, or "Do today" to pick it back up. */}
      {vWaiting.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 px-1 pt-2">
            <HourglassIcon className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" />
            <p className="text-xs font-medium text-zinc-400">Waiting on</p>
            <span className="text-xs tabular-nums text-zinc-300 dark:text-zinc-600">{vWaiting.length}</span>
          </div>
          {vWaiting.map(task => (
            pickable(task, <TaskItem
              key={task.id}
              task={task}
              carryover
              checkable
              highlight={task.id === revealId}
              onFilterTag={setActiveTag}
              activeTag={activeTag}
              onToggle={toggleTask}
              onCount={countTask}
              onDelete={deleteTask}
              onDoToday={doToday}
              onSchedule={scheduleTask}
              onTomorrow={moveToTomorrow}
              onSetDue={setDueDate}
              onEdit={editTask}
              onEditNote={editNote}
              onSetEstimate={setEstimate}
              onSetPriority={setPriority}
              onSetSubtasks={setSubtasks}
              onSetSomeday={setSomeday}
              onDuplicate={duplicateTask}
            />)
          ))}
        </div>
      )}

      {upcomingDays.map(group => (
        <div key={group.date} className="space-y-2.5">
          <p className="text-xs font-medium text-zinc-400 px-1 pt-2">{formatDayLabel(group.date)}</p>
          {group.items.map(task => (
            pickable(task, <TaskItem
              key={task.id}
              task={task}
              highlight={task.id === revealId}
              onFilterTag={setActiveTag}
              activeTag={activeTag}
              onToggle={toggleTask}
              onCount={countTask}
              onDelete={deleteTask}
              onEdit={editTask}
              onEditNote={editNote}
              onSchedule={scheduleTask}
              onTomorrow={moveToTomorrow}
              onSetDue={setDueDate}
              onSetEstimate={setEstimate}
              onSetTime={setTime}
              onSetPriority={setPriority}
              onSetSubtasks={setSubtasks}
              onSetSomeday={setSomeday}
              onSetWaiting={setWaiting}
              onDuplicate={duplicateTask}
            />)
          ))}
        </div>
      ))}

      {laterEvents.length > 0 && (
        <Link
          href="/week"
          className="flex items-center gap-1.5 rounded-lg px-1 py-1.5 text-xs text-zinc-400 transition-colors hover:text-zinc-900 dark:hover:text-white"
        >
          <CalendarInIcon className="h-3.5 w-3.5" />
          {laterEvents.length} later calendar {laterEvents.length === 1 ? 'event' : 'events'} in the Week view
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
          </svg>
        </Link>
      )}

      {/* Someday — a home for tasks you want to keep but not commit to a day.
          They wait quietly here, out of today and the tab count, until "Do
          today" or a scheduled day lifts one back into the plan. */}
      {vSomeday.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 px-1 pt-2">
            <svg className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5M12 12.75h.008v.008H12v-.008z" />
            </svg>
            <p className="text-xs font-medium text-zinc-400">Someday</p>
            <span className="text-xs tabular-nums text-zinc-300 dark:text-zinc-600">{vSomeday.length}</span>
          </div>
          {vSomeday.map(task => (
            pickable(task, <TaskItem
              key={task.id}
              task={task}
              carryover
              highlight={task.id === revealId}
              onFilterTag={setActiveTag}
              activeTag={activeTag}
              onToggle={toggleTask}
              onCount={countTask}
              onDelete={deleteTask}
              onDoToday={doToday}
              onSchedule={scheduleTask}
              onTomorrow={moveToTomorrow}
              onSetDue={setDueDate}
              onEdit={editTask}
              onEditNote={editNote}
              onSetEstimate={setEstimate}
              onSetPriority={setPriority}
              onSetSubtasks={setSubtasks}
              onDuplicate={duplicateTask}
            />)
          ))}
        </div>
      )}

      {/* Resting today — routines taken as a rest day. They step out of the
          agenda and every count (so a day off never nags or blocks "all done")
          but keep their streak, and a tap brings one back. Shown only when
          there's a rest day in play, so it adds nothing on an ordinary day. */}
      {vSkipped.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 px-1 pt-2">
            <MoonIcon className="w-3.5 h-3.5 flex-shrink-0 text-zinc-400" />
            <p className="text-xs font-medium text-zinc-400">Resting today</p>
            <span className="text-xs tabular-nums text-zinc-300 dark:text-zinc-600">{vSkipped.length}</span>
          </div>
          {vSkipped.map(task => (
            <div
              key={task.id}
              id={`task-${task.id}`}
              className={`flex items-center gap-3 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 px-4 py-3 ${task.id === revealId ? 'reveal-flash' : ''}`}
            >
              <button
                onClick={() => resumeRoutine(task.id)}
                title="Bring this routine back to today"
                className="flex-shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-300 transition-colors"
              >
                Resume
              </button>
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-400 dark:text-zinc-500">
                {stripTags(task.text)}
              </span>
              <span
                title="Rest day — your streak is safe"
                className="inline-flex flex-shrink-0 items-center gap-1 text-[10px] font-medium text-zinc-400 dark:text-zinc-500"
              >
                <ScheduleIcon kind="repeat" className="w-3 h-3" />
                {repeatContext(task)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 space-y-2.5">
        <DayNote key={`note-${restoreKey}`} />
        <WeekActivity tasks={tasks} />
        <DataControls tasks={tasks} onImport={importTasks} />
      </div>
      </>)}
    </div>
    {/* The paper version of today — hidden on screen, revealed only when
        printing (see DayPrintSheet and the print rules in globals.css). Reads
        the full day plus anything carried over, never a tag-filtered slice. */}
    <DayPrintSheet today={today} active={todayActive} done={todayDone} carryovers={carryovers} />
    </>
  )
}
