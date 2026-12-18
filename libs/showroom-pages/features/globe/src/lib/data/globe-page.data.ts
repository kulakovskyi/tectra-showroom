import { WeatherLook } from '../types/globe-page.interface';

export const STATION_URL = 'https://api.wheretheiss.at/v1/satellites/25544';
export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
export const STATION_EVERY_MS = 5000;
export const PATH_EVERY_MS = 600000;
export const PATH_MINUTES = 92;
export const CLOCK_EVERY_MS = 1000;
export const SHIFT_LIMIT = 12;

export const CITIES = [
  { id: 'warsaw', name: 'Warsaw', lat: 52.23, lon: 21.01 },
  { id: 'kyiv', name: 'Kyiv', lat: 50.45, lon: 30.52 },
  { id: 'london', name: 'London', lat: 51.51, lon: -0.13 },
  { id: 'paris', name: 'Paris', lat: 48.86, lon: 2.35 },
  { id: 'berlin', name: 'Berlin', lat: 52.52, lon: 13.4 },
  { id: 'madrid', name: 'Madrid', lat: 40.42, lon: -3.7 },
  { id: 'rome', name: 'Rome', lat: 41.9, lon: 12.5 },
  { id: 'istanbul', name: 'Istanbul', lat: 41.01, lon: 28.98 },
  { id: 'cairo', name: 'Cairo', lat: 30.04, lon: 31.24 },
  { id: 'nairobi', name: 'Nairobi', lat: -1.29, lon: 36.82 },
  { id: 'cape-town', name: 'Cape Town', lat: -33.92, lon: 18.42 },
  { id: 'dubai', name: 'Dubai', lat: 25.2, lon: 55.27 },
  { id: 'mumbai', name: 'Mumbai', lat: 19.08, lon: 72.88 },
  { id: 'bangkok', name: 'Bangkok', lat: 13.76, lon: 100.5 },
  { id: 'singapore', name: 'Singapore', lat: 1.35, lon: 103.82 },
  { id: 'shanghai', name: 'Shanghai', lat: 31.23, lon: 121.47 },
  { id: 'seoul', name: 'Seoul', lat: 37.57, lon: 126.98 },
  { id: 'tokyo', name: 'Tokyo', lat: 35.68, lon: 139.69 },
  { id: 'sydney', name: 'Sydney', lat: -33.87, lon: 151.21 },
  { id: 'auckland', name: 'Auckland', lat: -36.85, lon: 174.76 },
  { id: 'honolulu', name: 'Honolulu', lat: 21.31, lon: -157.86 },
  { id: 'los-angeles', name: 'Los Angeles', lat: 34.05, lon: -118.24 },
  { id: 'mexico-city', name: 'Mexico City', lat: 19.43, lon: -99.13 },
  { id: 'new-york', name: 'New York', lat: 40.71, lon: -74.01 },
  { id: 'toronto', name: 'Toronto', lat: 43.65, lon: -79.38 },
  { id: 'bogota', name: 'Bogotá', lat: 4.71, lon: -74.07 },
  { id: 'lima', name: 'Lima', lat: -12.05, lon: -77.04 },
  { id: 'sao-paulo', name: 'São Paulo', lat: -23.55, lon: -46.63 },
  { id: 'buenos-aires', name: 'Buenos Aires', lat: -34.6, lon: -58.38 },
  { id: 'reykjavik', name: 'Reykjavík', lat: 64.15, lon: -21.94 },
];

export const WEATHER_LOOKS: [number[], WeatherLook][] = [
  [[0], { text: 'Clear sky', icon: 'sun' }],
  [[1, 2], { text: 'Partly cloudy', icon: 'cloud' }],
  [[3], { text: 'Overcast', icon: 'cloud' }],
  [[45, 48], { text: 'Fog', icon: 'cloud' }],
  [[51, 53, 55, 56, 57], { text: 'Drizzle', icon: 'cloud-download' }],
  [[61, 63, 65, 66, 67, 80, 81, 82], { text: 'Rain', icon: 'cloud-download' }],
  [[71, 73, 75, 77, 85, 86], { text: 'Snow', icon: 'asterisk' }],
  [[95, 96, 99], { text: 'Thunderstorm', icon: 'bolt' }],
];
