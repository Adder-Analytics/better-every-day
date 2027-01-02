// Read a calendar file (.ics) and list the events it holds for the next few
// days, in this browser's local time. The other half of lib/calendar (which
// writes one): a meeting invite from an email, or a whole calendar exported
// from Google, Apple or Outlook, becomes something the planner can lay out
// next to the day's tasks. Everything happens here; the file is never sent
// anywhere.
//
// Covered: single and repeating events (RRULE with FREQ daily/weekly/monthly/
// yearly, INTERVAL, COUNT, UNTIL, BYDAY incl. "2nd Tuesday"/"last Friday",
// BYMONTHDAY, BYMONTH, BYSETPOS within a month), EXDATE exclusions, RECURRENCE-ID overrides, cancelled
// events, all-day events, and start times in UTC, a named time zone (TZID), or
// floating local time. A TZID the browser doesn't know (Outlook sometimes uses
// Windows names) is read as local time.

export type CalendarEvent = {
  // Stable per occurrence: the event's UID plus, for a repeating event, the
  // original start of that occurrence. Used to skip events already added.
  key: string
  title: string
  date: string // YYYY-MM-DD, local
  startMin: number | null // minutes since local midnight; null for all-day
  durationMin: number // 0 for all-day
  endEpoch: number // when it ends, for "already over" checks
  note?: string
}

type Prop = { name: string; params: Record<string, string>; value: string }

type Stamp = { dn: number; min: number | null; tz: string | null; utc: boolean }

const DAY_MS = 86_400_000
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

// ---- low-level parsing -----------------------------------------------------

// RFC 5545 folds long lines: a line starting with a space or tab continues
// the one before it.
function unfold(text: string): string[] {
  return text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

function parseLine(line: string): Prop | null {
  let inQuote = false
  let colon = -1
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') inQuote = !inQuote
    else if (ch === ':' && !inQuote) { colon = i; break }
  }
  if (colon <= 0) return null
  const head = line.slice(0, colon)
  const value = line.slice(colon + 1)
  const parts = head.match(/(?:[^;"]|"[^"]*")+/g) ?? []
  const name = (parts.shift() ?? '').toUpperCase()
  const params: Record<string, string> = {}
  for (const p of parts) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '')
  }
  return { name, params, value }
}

function unescapeText(s: string): string {
  return s.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c))
}

// Day number: whole days since 1970-01-01, so date math is plain integers.
const dayNum = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / DAY_MS)
function ymd(dn: number): [number, number, number] {
  const dt = new Date(dn * DAY_MS)
  return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()]
}
const weekday = (dn: number) => (((dn + 4) % 7) + 7) % 7 // 1970-01-01 was a Thursday
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const pad = (n: number) => String(n).padStart(2, '0')
const dateStr = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

function localDayNum(epoch: number): number {
  const d = new Date(epoch)
  return dayNum(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

const zoneCache = new Map<string, Intl.DateTimeFormat | null>()
function zoneFormat(tz: string): Intl.DateTimeFormat | null {
  if (!zoneCache.has(tz)) {
    try {
      zoneCache.set(tz, new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
      }))
    } catch {
      zoneCache.set(tz, null)
    }
  }
  return zoneCache.get(tz) ?? null
}

// How far a zone's wall clock is ahead of UTC at a given instant, in ms.
function zoneOffset(fmt: Intl.DateTimeFormat, epoch: number): number {
  const p: Record<string, number> = {}
  for (const part of fmt.formatToParts(new Date(epoch))) if (part.type !== 'literal') p[part.type] = Number(part.value)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute)
  return asUtc - Math.floor(epoch / 60000) * 60000
}

// The instant a wall-clock time happens: in UTC, in a named zone, or (no zone,
// or one this browser can't read) in local time.
function toEpoch(dn: number, min: number, tz: string | null, utc: boolean): number {
  const [y, m, d] = ymd(dn)
  if (utc) return Date.UTC(y, m - 1, d) + min * 60000
  const fmt = tz ? zoneFormat(tz) : null
  if (!fmt) return new Date(y, m - 1, d, Math.floor(min / 60), min % 60).getTime()
  const guess = Date.UTC(y, m - 1, d) + min * 60000
  let epoch = guess - zoneOffset(fmt, guess)
  epoch = guess - zoneOffset(fmt, epoch) // settle across a DST change
  return epoch
}

function parseStamp(prop: Prop | undefined): Stamp | null {
  if (!prop) return null
  const m = prop.value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!m) return null
  const dn = dayNum(+m[1], +m[2], +m[3])
  if (m[4] === undefined) return { dn, min: null, tz: null, utc: false }
  return { dn, min: +m[4] * 60 + +m[5], tz: prop.params.TZID ?? null, utc: !!m[7] }
}

const stampEpoch = (s: Stamp) => toEpoch(s.dn, s.min ?? 0, s.tz, s.utc)

// "PT1H30M", "P1D", "P2W" → minutes.
function parseDuration(v: string | undefined): number | null {
  const m = v?.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/)
  if (!m) return null
  const total = (+(m[2] ?? 0)) * 10080 + (+(m[3] ?? 0)) * 1440 + (+(m[4] ?? 0)) * 60 + (+(m[5] ?? 0)) + Math.round(+(m[6] ?? 0) / 60)
  return m[1] === '-' ? 0 : total
}

// Turn an event description into a readable note: HTML (Google sends some)
// reduced to text, and Google's long video-call boilerplate dropped (the call
// link is added back on its own line).
function cleanDescription(raw: string): string {
  let s = raw
  if (/<[a-z][^>]*>/i.test(s)) {
    s = s
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<a\s[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, (_, href: string, label: string) => (label.includes(href) || href.includes(label) ? href : `${label} ${href}`))
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  }
  s = s.replace(/-::~[:~]*[\s\S]*?-::~[:~]*-?/g, '')
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

// ---- repeat rules -----------------------------------------------------------

type Rule = {
  freq: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  interval: number
  count: number | null
  until: Stamp | null
  byDay: { n: number; wd: number }[]
  byMonthDay: number[]
  byMonth: number[]
  bySetPos: number[]
  wkst: number
}

function parseRule(v: string | undefined): Rule | null {
  if (!v) return null
  const parts: Record<string, string> = {}
  for (const kv of v.split(';')) {
    const [k, val] = kv.split('=')
    if (k && val) parts[k.toUpperCase()] = val.toUpperCase()
  }
  const freq = parts.FREQ
  if (freq !== 'DAILY' && freq !== 'WEEKLY' && freq !== 'MONTHLY' && freq !== 'YEARLY') return null
  const byDay = (parts.BYDAY ?? '').split(',').filter(Boolean).flatMap(code => {
    const m = code.match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/)
    return m ? [{ n: m[1] ? parseInt(m[1], 10) : 0, wd: WEEKDAYS.indexOf(m[2]) }] : []
  })
  const nums = (s: string | undefined) => (s ?? '').split(',').map(Number).filter(n => Number.isInteger(n) && n !== 0)
  return {
    freq,
    interval: Math.max(1, parseInt(parts.INTERVAL ?? '1', 10) || 1),
    count: parts.COUNT ? parseInt(parts.COUNT, 10) || null : null,
    until: parts.UNTIL ? parseStamp({ name: 'UNTIL', params: {}, value: parts.UNTIL }) : null,
    byDay,
    byMonthDay: nums(parts.BYMONTHDAY),
    byMonth: nums(parts.BYMONTH),
    bySetPos: nums(parts.BYSETPOS),
    wkst: parts.WKST ? Math.max(0, WEEKDAYS.indexOf(parts.WKST)) : 1,
  }
}

// Whether `dn` lands on the given BYDAY entry within its month ("2TU" is the
// second Tuesday, "-1FR" the last Friday, plain "MO" any Monday).
function matchesNthWeekday(dn: number, entry: { n: number; wd: number }): boolean {
  if (weekday(dn) !== entry.wd) return false
  if (entry.n === 0) return true
  const [y, m, d] = ymd(dn)
  if (entry.n > 0) return Math.ceil(d / 7) === entry.n
  return Math.floor((daysInMonth(y, m) - d) / 7) + 1 === -entry.n
}

function matchesMonthDay(dn: number, days: number[]): boolean {
  const [y, m, d] = ymd(dn)
  const dim = daysInMonth(y, m)
  return days.some(md => (md > 0 ? md === d : dim + md + 1 === d))
}

// BYSETPOS picks from the days a month's other BY rules match, in order: "-1"
// with BYMONTHDAY=28,29,30 is the 30th, or the month's last day when it is
// shorter; with BYDAY=MO,TU,WE,TH,FR it is the last weekday of the month.
// Applied per month, so a yearly rule is covered when it names one month.
function matchesSetPos(rule: Rule, dn: number, inSet: (x: number) => boolean): boolean {
  const [y, m, d] = ymd(dn)
  const first = dn - d + 1
  const set: number[] = []
  for (let x = first; x < first + daysInMonth(y, m); x++) if (inSet(x)) set.push(x)
  return rule.bySetPos.some(p => set[p > 0 ? p - 1 : set.length + p] === dn)
}

// Does a repeating event starting on `start` (a day number) recur on `dn`?
function recursOn(rule: Rule, start: number, dn: number): boolean {
  if (rule.bySetPos.length && (rule.freq === 'MONTHLY' || (rule.freq === 'YEARLY' && rule.byMonth.length === 1))) {
    const plain = { ...rule, bySetPos: [] }
    if (!recursOn(plain, start, dn)) return false
    // Days before the start still count toward the month's set positions.
    return matchesSetPos(rule, dn, x => recursOn(plain, Math.min(start, x), x))
  }
  if (dn < start) return false
  const [sy, sm, sd] = ymd(start)
  const [y, m] = ymd(dn)
  if (rule.byMonth.length && !rule.byMonth.includes(m)) return false
  switch (rule.freq) {
    case 'DAILY':
      if ((dn - start) % rule.interval !== 0) return false
      if (rule.byDay.length && !rule.byDay.some(b => b.wd === weekday(dn))) return false
      return !rule.byMonthDay.length || matchesMonthDay(dn, rule.byMonthDay)
    case 'WEEKLY': {
      const days = rule.byDay.length ? rule.byDay.map(b => b.wd) : [weekday(start)]
      if (!days.includes(weekday(dn))) return false
      const weekOf = (x: number) => x - ((weekday(x) - rule.wkst + 7) % 7)
      return ((weekOf(dn) - weekOf(start)) / 7) % rule.interval === 0
    }
    case 'MONTHLY': {
      if (((y - sy) * 12 + (m - sm)) % rule.interval !== 0) return false
      const okDay = !rule.byDay.length || rule.byDay.some(b => matchesNthWeekday(dn, b))
      const okMonthDay = !rule.byMonthDay.length || matchesMonthDay(dn, rule.byMonthDay)
      if (!rule.byDay.length && !rule.byMonthDay.length) return ymd(dn)[2] === sd
      return okDay && okMonthDay
    }
    case 'YEARLY': {
      if ((y - sy) % rule.interval !== 0) return false
      if (!rule.byMonth.length && m !== sm) return false
      if (rule.byDay.length) return rule.byDay.some(b => matchesNthWeekday(dn, b))
      if (rule.byMonthDay.length) return matchesMonthDay(dn, rule.byMonthDay)
      return ymd(dn)[2] === sd
    }
  }
}

// ---- events -----------------------------------------------------------------

type RawEvent = Map<string, Prop[]>

function first(ev: RawEvent, name: string): Prop | undefined {
  return ev.get(name)?.[0]
}

function readEvents(text: string): RawEvent[] {
  const events: RawEvent[] = []
  let current: RawEvent | null = null
  let depth = 0 // nested components (VALARM) inside an event are skipped
  for (const line of unfold(text)) {
    if (!line) continue
    const upper = line.toUpperCase()
    if (upper === 'BEGIN:VEVENT') { current = new Map(); depth = 0; continue }
    if (!current) continue
    if (upper === 'END:VEVENT') { events.push(current); current = null; continue }
    if (upper.startsWith('BEGIN:')) { depth++; continue }
    if (upper.startsWith('END:')) { depth = Math.max(0, depth - 1); continue }
    if (depth > 0) continue
    const prop = parseLine(line)
    if (!prop) continue
    const list = current.get(prop.name) ?? []
    list.push(prop)
    current.set(prop.name, list)
  }
  return events
}

export type ParsedCalendar = { events: CalendarEvent[]; total: number }

// Every event occurrence that falls on a local date from `fromDate` through
// `days` days later (inclusive of the first, exclusive of the end), sorted by
// date and time. `total` is how many events the file held at all, so the UI
// can tell an empty file from one whose events are all outside the window.
// Throws a readable message when the file isn't a calendar.
export function parseCalendar(text: string, fromDate: string, days: number): ParsedCalendar {
  if (!/BEGIN:VCALENDAR/i.test(text) && !/BEGIN:VEVENT/i.test(text)) {
    throw new Error("That file isn't a calendar file. Pick one ending in .ics.")
  }
  const raw = readEvents(text)
  const [fy, fm, fd] = fromDate.split('-').map(Number)
  const winStart = dayNum(fy, fm, fd)
  const winEnd = winStart + days // exclusive

  // Overrides of single occurrences of a repeating event, keyed by UID and the
  // original start they replace. The series skips those occurrences; the
  // override (unless cancelled) is listed on its own.
  const overridden = new Set<string>()
  for (const ev of raw) {
    const rid = parseStamp(first(ev, 'RECURRENCE-ID'))
    const uid = first(ev, 'UID')?.value
    if (rid && uid) overridden.add(`${uid}@${stampEpoch(rid)}`)
  }

  const out: CalendarEvent[] = []
  const add = (ev: RawEvent, key: string, startEpoch: number, allDayDn: number | null, durationMin: number) => {
    const title = unescapeText(first(ev, 'SUMMARY')?.value ?? '').replace(/\s+/g, ' ').trim() || 'Untitled event'
    const location = unescapeText(first(ev, 'LOCATION')?.value ?? '').trim()
    const description = cleanDescription(unescapeText(first(ev, 'DESCRIPTION')?.value ?? ''))
    const call = first(ev, 'X-GOOGLE-CONFERENCE')?.value.trim()
    const noteParts = [location, call && !description.includes(call) ? call : '', description].filter(Boolean)
    const note = noteParts.join('\n\n').slice(0, 2000) || undefined
    if (allDayDn !== null) {
      // An all-day event shows on each day it covers (a three-day trip is three
      // days), within the window.
      const span = Math.max(1, Math.round(durationMin / 1440))
      for (let i = 0; i < span; i++) {
        const dn = allDayDn + i
        if (dn < winStart || dn >= winEnd) continue
        const [y, m, d] = ymd(dn)
        out.push({ key: span > 1 ? `${key}#${i}` : key, title, date: dateStr(y, m, d), startMin: null, durationMin: 0, endEpoch: new Date(y, m - 1, d + 1).getTime(), note })
      }
      return
    }
    const ldn = localDayNum(startEpoch)
    if (ldn < winStart || ldn >= winEnd) return
    const start = new Date(startEpoch)
    const startMin = start.getHours() * 60 + start.getMinutes()
    const [y, m, d] = ymd(ldn)
    out.push({ key, title, date: dateStr(y, m, d), startMin, durationMin, endEpoch: startEpoch + durationMin * 60000, note })
  }

  for (const ev of raw) {
    if ((first(ev, 'STATUS')?.value ?? '').toUpperCase() === 'CANCELLED') continue
    const start = parseStamp(first(ev, 'DTSTART'))
    if (!start) continue
    const uid = first(ev, 'UID')?.value ?? `${first(ev, 'SUMMARY')?.value ?? ''}@${start.dn}:${start.min}`
    const allDay = start.min === null
    const end = parseStamp(first(ev, 'DTEND'))
    let durationMin: number
    if (allDay) {
      durationMin = end ? Math.max(1, end.dn - start.dn) * 1440 : (parseDuration(first(ev, 'DURATION')?.value) ?? 1440)
    } else if (end && end.min !== null) {
      durationMin = Math.max(0, Math.round((stampEpoch(end) - stampEpoch(start)) / 60000))
    } else {
      durationMin = parseDuration(first(ev, 'DURATION')?.value) ?? 0
    }

    const rid = parseStamp(first(ev, 'RECURRENCE-ID'))
    const rule = rid ? null : parseRule(first(ev, 'RRULE')?.value)
    if (!rule) {
      const key = rid ? `${uid}@${stampEpoch(rid)}` : uid
      add(ev, key, stampEpoch(start), allDay ? start.dn : null, durationMin)
      continue
    }

    const exdates = new Set<number>()
    for (const p of ev.get('EXDATE') ?? []) {
      for (const v of p.value.split(',')) {
        const s = parseStamp({ ...p, value: v })
        if (s) exdates.add(allDay || s.min === null ? s.dn : stampEpoch(s))
      }
    }
    const untilEpoch = rule.until ? (rule.until.min === null ? toEpoch(rule.until.dn + 1, 0, null, false) - 1 : stampEpoch(rule.until)) : Infinity
    // With COUNT the occurrences have to be counted from the very first one;
    // without it, matching is pure arithmetic, so start just before the window.
    // A timed event can land on the previous or next local date, so the scan
    // reaches a day past each edge.
    const scanFrom = rule.count ? start.dn : Math.max(start.dn, winStart - 2)
    const scanTo = winEnd + 1
    let seen = 0
    for (let dn = scanFrom; dn <= scanTo && dn - scanFrom < 40_000; dn++) {
      if (!recursOn(rule, start.dn, dn)) continue
      seen++
      if (rule.count && seen > rule.count) break
      const occEpoch = allDay ? toEpoch(dn, 0, null, false) : toEpoch(dn, start.min!, start.tz, start.utc)
      if (occEpoch > untilEpoch) break
      if (exdates.has(allDay ? dn : occEpoch)) continue
      const origKey = `${uid}@${allDay ? toEpoch(dn, 0, null, false) : occEpoch}`
      if (overridden.has(`${uid}@${occEpoch}`) || overridden.has(origKey)) continue
      add(ev, origKey, occEpoch, allDay ? dn : null, durationMin)
    }
  }

  out.sort((a, b) => a.date.localeCompare(b.date) || (a.startMin ?? -1) - (b.startMin ?? -1) || a.title.localeCompare(b.title))
  return { events: out, total: raw.length }
}
