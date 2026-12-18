/** A place on the Earth in degrees. */
export interface GeoPoint {
  lat: number;
  lon: number;
}

/** A city marker on the globe. */
export interface GlobeCity extends GeoPoint {
  id: string;
  name: string;
}

/** Which layers are drawn. */
export interface GlobeLayers {
  clouds: boolean;
  lights: boolean;
  station: boolean;
}

/** What the page hears from the globe. */
export interface GlobeEvents {
  pick: (id: string) => void;
}
