'use strict';
// Timezone policy: every timestamp is stored as TIMESTAMPTZ (UTC instant).
// "Today", weeks and months used in reports are UTC calendar boundaries.

const TODAY_START_SQL = `(date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`;
const utcDay = (placeholder) => `(${placeholder}::date::timestamp AT TIME ZONE 'UTC')`;
const DAY_MS = 86400000;

function monthBounds(month) {
  let y;
  let m;
  if (month) {
    [y, m] = month.split('-').map(Number);
  } else {
    const now = new Date();
    y = now.getUTCFullYear();
    m = now.getUTCMonth() + 1;
  }
  return {
    from: new Date(Date.UTC(y, m - 1, 1)),
    to: new Date(Date.UTC(y, m, 1)),
    label: `${y}-${String(m).padStart(2, '0')}`,
  };
}

function addMonths(date, delta) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, 1));
  return monthBounds(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
}

// Weeks start on Monday (UTC).
function weekBounds(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return { from: d, to: new Date(d.getTime() + 7 * DAY_MS) };
}

module.exports = { TODAY_START_SQL, utcDay, monthBounds, addMonths, weekBounds, DAY_MS };
