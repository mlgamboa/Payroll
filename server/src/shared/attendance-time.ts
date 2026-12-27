const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function missedMinutes(start: string, end: string, timeIn: string | null, timeOut: string | null) {
  const from = minutes(start);
  const to = minutes(end) + (minutes(end) < from ? 1440 : 0);
  // Anchor clock-only punches to the day nearest the shift, including overnight shifts.
  const midpoint = (from + to) / 2;
  function punch(time: string) {
    const value = minutes(time);
    return value + Math.round((midpoint - value) / 1440) * 1440;
  }
  const late = timeIn ? Math.max(0, punch(timeIn) - from) : 0;
  const early = timeOut ? Math.max(0, to - punch(timeOut)) : 0;
  return Math.min(to - from, late + early);
}
