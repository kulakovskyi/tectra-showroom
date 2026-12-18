/** Current weather and daylight of a city, from Open-Meteo. */
export interface CityWeather {
  temperature: number;
  feels: number;
  code: number;
  wind: number;
  humidity: number;
  timezone: string;
  sunrise: string;
  sunset: string;
}

/** Where the space station is now. */
export interface StationNow {
  lat: number;
  lon: number;
  altitude: number;
  velocity: number;
  visibility: string;
}

/** Text and icon for a weather code. */
export interface WeatherLook {
  text: string;
  icon: string;
}
