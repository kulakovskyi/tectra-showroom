import * as THREE from 'three';
import { DEGREE } from '../data/globe.data';
import { GeoPoint } from '../types/globe.interface';

/** A point on a sphere of `radius` for a latitude and longitude, matching the equirectangular map on a three.js sphere. */
export function geoToVector(point: GeoPoint, radius = 1, target = new THREE.Vector3()): THREE.Vector3 {
  const lat = point.lat * DEGREE;
  const phi = (point.lon + 180) * DEGREE;
  return target.set(-Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)).multiplyScalar(radius);
}

/** The point on the Earth where the sun is overhead at a moment (declination and the hour angle; good to about a degree). */
export function subsolarPoint(date: Date): GeoPoint {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date.getTime() - start) / 86400000;
  const lat = -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10));
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lon = -15 * (hours - 12);
  return { lat, lon: ((lon + 540) % 360) - 180 };
}
