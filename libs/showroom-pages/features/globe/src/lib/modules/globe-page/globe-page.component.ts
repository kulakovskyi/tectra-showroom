import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { GlobeLayers, GlobeScene } from '@showroom-engine/globe';
import { TxIcon } from '@tectra-ng/icons';
import { TxButton } from '@tectra-ng/ui/button';
import { TxProgressSpinner } from '@tectra-ng/ui/progress-spinner';
import { TxSelect } from '@tectra-ng/ui/select';
import { TxSkeleton } from '@tectra-ng/ui/skeleton';
import { TxSlider } from '@tectra-ng/ui/slider';
import { TxToggleButton } from '@tectra-ng/ui/toggle-button';
import {
  CITIES,
  CLOCK_EVERY_MS,
  PATH_EVERY_MS,
  PATH_MINUTES,
  SHIFT_LIMIT,
  STATION_EVERY_MS,
  STATION_URL,
  WEATHER_URL,
} from '../../data/globe-page.data';
import { clockIn, dayLength, weatherLook } from '../../functions/weather.function';
import { CityWeather, StationNow } from '../../types/globe-page.interface';

@Component({
  selector: 'shw-globe-page',
  imports: [FormsModule, TxIcon, TxButton, TxProgressSpinner, TxSelect, TxSkeleton, TxSlider, TxToggleButton],
  templateUrl: './globe-page.component.html',
  styleUrl: './globe-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GlobePageComponent {
  private document = inject(DOCUMENT);
  private stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private scene: GlobeScene | null = null;
  protected cities = [...CITIES].sort((a, b) => a.name.localeCompare(b.name));
  protected shiftLimit = SHIFT_LIMIT;
  protected ready = signal(false);
  protected now = signal(new Date());
  protected shift = signal(0);
  protected layers = signal<GlobeLayers>({ clouds: true, lights: true, station: true });
  protected cityId = signal<string | null>(null);
  protected weather = signal<CityWeather | null>(null);
  protected weatherState = signal<'idle' | 'loading' | 'error'>('idle');
  protected station = signal<StationNow | null>(null);
  protected moment = computed(() => new Date(this.now().getTime() + this.shift() * 3600000));
  protected city = computed(() => CITIES.find((city) => city.id === this.cityId()) ?? null);
  protected utc = computed(() => clockIn(this.moment(), 'UTC'));
  protected localTime = computed(() => {
    const weather = this.weather();
    return weather ? clockIn(this.moment(), weather.timezone) : '';
  });
  protected look = computed(() => weatherLook(this.weather()?.code ?? -1));
  protected daylight = computed(() => {
    const weather = this.weather();
    return weather ? dayLength(weather.sunrise, weather.sunset) : '';
  });
  protected shiftLabel = computed(() => {
    const shift = this.shift();
    if (shift === 0) return 'Now';
    return `${shift > 0 ? '+' : '−'}${Math.abs(shift)} h`;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { GlobeScene } = await import('@showroom-engine/globe');
      const scene = new GlobeScene();
      this.scene = scene;
      destroyRef.onDestroy(() => scene.dispose());
      scene.attach(this.stage().nativeElement);
      await scene.init({ pick: (id) => this.pickCity(id) });
      scene.setCities(CITIES);
      scene.setLayers(this.layers());
      this.ready.set(true);
      const view = this.document.defaultView;
      if (!view) return;
      const clock = view.setInterval(() => {
        this.now.set(new Date());
        scene.setMoment(this.moment());
      }, CLOCK_EVERY_MS);
      const station = view.setInterval(() => void this.loadStation(), STATION_EVERY_MS);
      const path = view.setInterval(() => void this.loadPath(), PATH_EVERY_MS);
      destroyRef.onDestroy(() => {
        view.clearInterval(clock);
        view.clearInterval(station);
        view.clearInterval(path);
      });
      await this.loadStation();
      await this.loadPath();
    });
  }

  protected toggle(layer: keyof GlobeLayers, on: boolean): void {
    this.layers.update((layers) => ({ ...layers, [layer]: on }));
    this.scene?.setLayers(this.layers());
  }

  protected setShift(hours: number): void {
    this.shift.set(hours);
    this.scene?.setMoment(this.moment());
  }

  protected pickCity(id: string | null): void {
    const city = CITIES.find((item) => item.id === id);
    if (!city) return;
    this.cityId.set(city.id);
    this.scene?.focus(city, city.id);
    void this.loadWeather(city.lat, city.lon);
  }

  protected findStation(): void {
    const station = this.station();
    if (station) this.scene?.focus(station);
  }

  protected round(value: number, digits = 0): string {
    return value.toFixed(digits);
  }

  protected degrees(value: number, positive: string, negative: string): string {
    return `${Math.abs(value).toFixed(1)}° ${value >= 0 ? positive : negative}`;
  }

  protected timeOf(iso: string): string {
    return iso.slice(11, 16);
  }

  private async loadWeather(lat: number, lon: number): Promise<void> {
    this.weatherState.set('loading');
    this.weather.set(null);
    const query = `latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
    try {
      const response = await fetch(`${WEATHER_URL}?${query}`);
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as {
        timezone: string;
        current: {
          temperature_2m: number;
          apparent_temperature: number;
          weather_code: number;
          wind_speed_10m: number;
          relative_humidity_2m: number;
        };
        daily: { sunrise: string[]; sunset: string[] };
      };
      this.weather.set({
        temperature: data.current.temperature_2m,
        feels: data.current.apparent_temperature,
        code: data.current.weather_code,
        wind: data.current.wind_speed_10m,
        humidity: data.current.relative_humidity_2m,
        timezone: data.timezone,
        sunrise: data.daily.sunrise[0],
        sunset: data.daily.sunset[0],
      });
      this.weatherState.set('idle');
    } catch {
      this.weatherState.set('error');
    }
  }

  private async loadStation(): Promise<void> {
    try {
      const response = await fetch(STATION_URL);
      if (!response.ok) return;
      const data = (await response.json()) as {
        latitude: number;
        longitude: number;
        altitude: number;
        velocity: number;
        visibility: string;
      };
      const now = {
        lat: data.latitude,
        lon: data.longitude,
        altitude: data.altitude,
        velocity: data.velocity,
        visibility: data.visibility,
      };
      this.station.set(now);
      this.scene?.setStation(now, this.path);
    } catch {
      return;
    }
  }

  private path: { lat: number; lon: number }[] = [];

  private async loadPath(): Promise<void> {
    const start = Math.floor(Date.now() / 1000);
    const stamps = Array.from({ length: 10 }, (_, i) => start + Math.round((i * PATH_MINUTES * 60) / 9));
    try {
      const response = await fetch(`${STATION_URL}/positions?timestamps=${stamps.join(',')}`);
      if (!response.ok) return;
      const data = (await response.json()) as { latitude: number; longitude: number }[];
      this.path = data.map((point) => ({ lat: point.latitude, lon: point.longitude }));
      const station = this.station();
      if (station) this.scene?.setStation(station, this.path);
    } catch {
      return;
    }
  }
}
