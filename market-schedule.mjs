// Weekday daily evaluation, not an exchange holiday calendar or live feed.
export function scheduledWindow(now){return now.getUTCHours()>=6&&![0,6].includes(now.getUTCDay())}
