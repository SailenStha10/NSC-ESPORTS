// Everything about the event itself, as printed on the posters.
export const EVENT = {
  college: 'New Summit College',
  dates: '18 and 19 Poush 2083',
  datesAD: '2 and 3 January 2027',
  firstDay: '2027-01-02',
  days: 2,
  place: 'Shantinagar Gate, New Baneshwor, Kathmandu',
  phones: ['01-4620522', '01-5911525'],
  site: 'www.newsummit.edu.np',
  email: 'info@newsummit.edu.np',
};

/** Where we are relative to the event, by the date in Kathmandu. */
export function eventStatus(now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(now);
  const day = Math.round((Date.parse(today) - Date.parse(EVENT.firstDay)) / 86400000);
  if (day < -1) return `Starts in ${-day} days`;
  if (day === -1) return 'Starts tomorrow';
  if (day < EVENT.days) return `Day ${day + 1} is on today`;
  return 'This edition has finished';
}
