// Today's timed tasks, as a calendar file (.ics) you can open in Google
// Calendar, Apple Calendar, Outlook, or any app that reads iCalendar. It exists
// to close the one gap the in-app reminders can't: those only fire while this
// tab is open. Hand your schedule to a real calendar and its own alarms nudge
// your phone even when the planner is closed. Nothing leaves the browser — the
// file is built here and handed straight to a download.
//
// Only timed tasks become events (an untimed to-do isn't a calendar entry).
// Times are written as "floating" local times — no timezone and no UTC "Z" — so
// a 9 AM task lands at 9 AM on whatever device opens it, matching how the app
// treats a time of day. Each event carries a display alarm at its start.

import { type Task, isDueOn, weekdayOf } from './planner'
import { extractTags, stripTags } from './tags'

// RFC 5545 text escaping: backslash, semicolon, comma, and newlines are special
// in a property value and must be escaped so a title like "Email a, b; c" reads
// back intact.
function escapeText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

const pad = (n: number): string => String(n).padStart(2, '0')

// A local floating datetime (YYYYMMDDTHHMMSS, no zone) for `min` minutes into
// `dateStr`. The wall-clock math is done in UTC purely as arithmetic — Date.UTC
// never applies a local offset — so adding an estimate that crosses midnight
// rolls the date correctly without any timezone drifting the result.
function floatingStamp(dateStr: string, min: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d) + min * 60000)
  return (
    `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}` +
    `T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`
  )
}

// A UTC timestamp (…Z) for DTSTAMP — when the file was generated.
function utcStamp(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  )
}

// A bare time with no estimate is a moment, not a block; give its event a short
// nominal length so a calendar has something to draw. Matches the timeline's
// treatment of an untimed-length task.
const DEFAULT_EVENT_MIN = 30

// Fold a content line to 75 octets per RFC 5545: long lines continue on the
// next physical line, which begins with a single space. Counted in UTF-8 bytes
// and split only on whole code points, so a multi-byte character is never cut.
function foldLine(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  let out = ''
  let seg = ''
  let segBytes = 0
  let limit = 75 // first physical line; continuations lose one octet to the space
  for (const ch of line) {
    const chBytes = enc.encode(ch).length
    if (segBytes + chBytes > limit) {
      out += (out ? '\r\n ' : '') + seg
      seg = ch
      segBytes = chBytes
      limit = 74
    } else {
      seg += ch
      segBytes += chBytes
    }
  }
  return out + (out ? '\r\n ' : '') + seg
}

// The calendar day after dateStr (YYYY-MM-DD), counted in UTC as plain date
// arithmetic so no local offset moves it.
function nextDay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

const RRULE_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

// A routine's repeat as an RFC 5545 RRULE, for an event that starts on one of
// its due days. Mirrors isDueOn: a monthly or yearly date past the 28th falls
// to the month's last day in short months (BYSETPOS=-1 over the candidate
// days), "every N days" counts from a due day, and a planned end becomes UNTIL.
// Null for a one-off, a paused routine, and the two cadences with no fixed
// days ("3 times a week", "3 days after done"), which a calendar can't repeat.
export function calendarRule(t: Task): string | null {
  if (!t.repeat || t.pausedSince) return null
  const [, am, ad] = t.createdDate.split('-').map(Number)
  const clampDays = (d: number) => Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')
  let rule: string
  switch (t.repeat) {
    case 'daily': rule = 'FREQ=DAILY'; break
    case 'weekdays': rule = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'; break
    case 'weekly': rule = `FREQ=WEEKLY;BYDAY=${RRULE_DAYS[weekdayOf(t.createdDate)]}`; break
    case 'days': {
      const days = [...new Set(t.repeatDays ?? [])].filter(d => d >= 0 && d <= 6).sort()
      if (days.length === 0) return null
      rule = `FREQ=WEEKLY;BYDAY=${days.map(d => RRULE_DAYS[d]).join(',')}`
      break
    }
    case 'monthly':
      if (t.repeatNth != null) rule = `FREQ=MONTHLY;BYDAY=${t.repeatNth}${RRULE_DAYS[weekdayOf(t.createdDate)]}`
      else if (ad === 31) rule = 'FREQ=MONTHLY;BYMONTHDAY=-1'
      else rule = ad > 28 ? `FREQ=MONTHLY;BYMONTHDAY=${clampDays(ad)};BYSETPOS=-1` : `FREQ=MONTHLY;BYMONTHDAY=${ad}`
      break
    case 'yearly':
      rule = ad > 28
        ? `FREQ=YEARLY;BYMONTH=${am};BYMONTHDAY=${clampDays(ad)};BYSETPOS=-1`
        : `FREQ=YEARLY;BYMONTH=${am};BYMONTHDAY=${ad}`
      break
    case 'interval': rule = `FREQ=DAILY;INTERVAL=${Math.max(2, Math.round(t.repeatEvery ?? 2))}`; break
    default: return null
  }
  if (t.repeatUntil) rule += `;UNTIL=${t.repeatUntil.replace(/-/g, '')}T235959`
  return rule
}

// The day a single task's calendar event starts on, or null when it can't go
// on a calendar: no time of day, finished, on Someday, or a routine with no
// repeat a calendar can follow (see calendarRule) or no due day left. A one-off
// sits on its own day, or today if it was carried over; a routine starts on
// its next due day from today.
export function calendarStart(t: Task, today: string): string | null {
  if (t.timeMin == null || t.done || t.someday) return null
  if (!t.repeat) return t.createdDate > today ? t.createdDate : today
  if (!calendarRule(t)) return null
  let d = t.createdDate > today ? t.createdDate : today
  for (let i = 0; i < 400; i++, d = nextDay(d)) {
    if (isDueOn(t, d)) return d
  }
  return null
}

// Build the iCalendar document for the given tasks placed on `dateStr`. Untimed
// tasks are skipped. `now` is injected so the caller owns the clock. Returns the
// full VCALENDAR text (CRLF-terminated) ready to hand to a download.
export function tasksToICS(tasks: Task[], dateStr: string, now: Date = new Date()): string {
  return buildICS(tasks.map(t => ({ task: t, date: dateStr })), now)
}

// One task as its own calendar file, starting on calendarStart's day. A routine
// repeats in the calendar on the same days it's due here.
export function taskToICS(t: Task, today: string, now: Date = new Date()): string | null {
  const date = calendarStart(t, today)
  return date ? buildICS([{ task: t, date }], now) : null
}

// Each task placed on its date. A routine due on that date carries its repeat
// rule and an id that stays the same across exports, so a calendar that
// already has it can match it instead of adding a second series.
function buildICS(items: { task: Task; date: string }[], now: Date): string {
  const dtstamp = utcStamp(now)
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Better Every Day//Daily Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  for (const { task: t, date: dateStr } of items) {
    if (t.timeMin == null) continue
    const rule = t.repeat && isDueOn(t, dateStr) ? calendarRule(t) : null
    const len = t.estimateMin && t.estimateMin > 0 ? t.estimateMin : DEFAULT_EVENT_MIN
    const title = stripTags(t.text) || t.text.trim()
    const tags = extractTags(t.text)
    lines.push('BEGIN:VEVENT')
    lines.push(rule ? `UID:${t.id}@better-every-day` : `UID:${t.id}-${dateStr}@better-every-day`)
    lines.push(`DTSTAMP:${dtstamp}`)
    lines.push(`DTSTART:${floatingStamp(dateStr, t.timeMin)}`)
    lines.push(`DTEND:${floatingStamp(dateStr, t.timeMin + len)}`)
    if (rule) lines.push(`RRULE:${rule}`)
    lines.push(`SUMMARY:${escapeText(title)}`)
    if (t.note) lines.push(`DESCRIPTION:${escapeText(t.note)}`)
    if (tags.length) lines.push(`CATEGORIES:${tags.map(escapeText).join(',')}`)
    // A display alarm at the task's start — the reason to export at all: the
    // calendar nudges you even when this planner isn't open.
    lines.push('BEGIN:VALARM')
    lines.push('ACTION:DISPLAY')
    lines.push(`DESCRIPTION:${escapeText(title)}`)
    lines.push('TRIGGER:PT0S')
    lines.push('END:VALARM')
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

export function icsFilename(date: string): string {
  return `better-every-day-${date}.ics`
}

// A file name from a task's title: "Call dentist" becomes call-dentist.ics.
export function taskIcsFilename(t: Task): string {
  const slug = (stripTags(t.text) || t.text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
  return `${slug || 'task'}.ics`
}

// Hand a calendar file to the browser as a download. On a phone, opening it
// offers to add the event to the calendar app.
export function downloadICS(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
