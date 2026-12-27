export const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

/**
 * Returns year, 0-indexed month, day-of-month, and YYYY-MM-DD in Bangladesh time (UTC+6).
 */
export const getBdDateParts = (d = new Date()) => {
  const input = d instanceof Date ? d : new Date(d);
  const shifted = new Date(input.getTime() + BD_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateStr };
};

export const toBdDateStr = (d = new Date()) => getBdDateParts(d).dateStr;

/**
 * Returns UTC Date instants matching 00:00:00.000 to 23:59:59.999 in Bangladesh time (UTC+6).
 */
export const getBdDayRange = (dateStr) => {
  const targetDateStr = dateStr || toBdDateStr();
  const [y, m, d] = targetDateStr.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - BD_OFFSET_MS);
  const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - BD_OFFSET_MS);
  const noon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0) - BD_OFFSET_MS);
  return { dateStr: targetDateStr, start, end, noon };
};

/**
 * Returns UTC Date instants matching [start of month, start of next month) in Bangladesh time (UTC+6).
 */
export const getBdMonthRange = (year, month) => {
  const nowParts = getBdDateParts();
  const targetYear = year !== undefined && year !== null ? parseInt(year, 10) : nowParts.year;
  const targetMonth = month !== undefined && month !== null ? parseInt(month, 10) : nowParts.month;
  const start = new Date(Date.UTC(targetYear, targetMonth, 1, 0, 0, 0, 0) - BD_OFFSET_MS);
  const end = new Date(Date.UTC(targetYear, targetMonth + 1, 1, 0, 0, 0, 0) - BD_OFFSET_MS);
  const daysInMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return { year: targetYear, month: targetMonth, start, end, daysInMonth };
};

/**
 * Returns UTC Date instants matching [Jan 1, next Jan 1) in Bangladesh time (UTC+6).
 */
export const getBdYearRange = (year) => {
  const targetYear = year !== undefined && year !== null ? parseInt(year, 10) : getBdDateParts().year;
  const start = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0) - BD_OFFSET_MS);
  const end = new Date(Date.UTC(targetYear + 1, 0, 1, 0, 0, 0, 0) - BD_OFFSET_MS);
  return { year: targetYear, start, end };
};
