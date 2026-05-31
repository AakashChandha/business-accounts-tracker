/** ISO week key: YYYY_W01 .. YYYY_W53 */
export function getWeekKey(date = new Date()) {
  const { year, week } = getISOWeek(date);
  return `${year}_W${String(week).padStart(2, '0')}`;
}

export function parseWeekKey(weekKey) {
  const match = /^(\d{4})_W(\d{2})$/.exec(weekKey);
  if (!match) {
    throw new Error(`Invalid week key: ${weekKey}`);
  }
  return { year: Number(match[1]), week: Number(match[2]) };
}

export function getWeekKeyFromDateTime(isoDateTime) {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date_time: ${isoDateTime}`);
  }
  return getWeekKey(date);
}

export function compareWeekKeys(a, b) {
  const pa = parseWeekKey(a);
  const pb = parseWeekKey(b);
  if (pa.year !== pb.year) return pa.year - pb.year;
  return pa.week - pb.week;
}

/** ISO 8601 week-numbering year and week */
export function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return { year: d.getUTCFullYear(), week };
}

export function formatWeekLabel(weekKey) {
  const { year, week } = parseWeekKey(weekKey);
  return `Week ${week}, ${year}`;
}

/** ISO week Monday 00:00 UTC through Sunday 23:59:59.999 UTC */
export function getWeekDateRange(weekKey) {
  const { year, week } = parseWeekKey(weekKey);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1);
  const start = new Date(week1Monday);
  start.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  end.setUTCHours(23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function isDateTimeInWeek(isoDateTime, weekKey) {
  return getWeekKeyFromDateTime(isoDateTime) === weekKey;
}

/** Parse HTML date input (YYYY-MM-DD) to ISO at local noon — avoids timezone day shifts. */
export function parseOrderDateInput(dateString, options = {}) {
  const { required = false } = options;
  const fail = (message) => {
    if (required) throw new Error(message);
    return new Date().toISOString();
  };

  if (dateString == null || dateString === '') {
    return fail('Order date is required (YYYY-MM-DD)');
  }

  const trimmed = String(dateString).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return fail(`Invalid order date: ${dateString}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (Number.isNaN(parsed.getTime())) {
    return fail(`Invalid order date: ${dateString}`);
  }
  return parsed.toISOString();
}

/** Resolve order date_time from IPC payload (prefers explicit date_time, then order_date). */
export function resolveOrderDateTime(orderData) {
  if (orderData?.date_time) {
    const existing = new Date(orderData.date_time);
    if (!Number.isNaN(existing.getTime())) {
      return orderData.date_time;
    }
  }
  return parseOrderDateInput(orderData?.order_date, { required: true });
}

/** Today's date as YYYY-MM-DD in local timezone. */
export function todayDateInputValue() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
