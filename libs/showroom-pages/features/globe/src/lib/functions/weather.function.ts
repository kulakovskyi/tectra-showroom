import { WEATHER_LOOKS } from '../data/globe-page.data';
import { WeatherLook } from '../types/globe-page.interface';

/** Text and icon for a WMO weather code. */
export function weatherLook(code: number): WeatherLook {
  return WEATHER_LOOKS.find(([codes]) => codes.includes(code))?.[1] ?? { text: 'Unknown', icon: 'question' };
}

/** Time of day in a time zone, as HH:MM. */
export function clockIn(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(date);
  } catch {
    return '';
  }
}

/** Length of daylight between two local ISO times, as "11 h 42 min". */
export function dayLength(sunrise: string, sunset: string): string {
  const minutes = Math.round((Date.parse(sunset) - Date.parse(sunrise)) / 60000);
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
