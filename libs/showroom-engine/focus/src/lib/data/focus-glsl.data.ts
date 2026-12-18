export const WINDOW_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const WINDOW_FRAGMENT = `
uniform float uTime;
uniform float uRain;
uniform vec3 uTop;
uniform vec3 uBottom;
uniform float uCity;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 sky = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
  float skyline = step(vUv.y, 0.18 + 0.12 * step(0.5, hash(floor(vec2(vUv.x * 14.0, 0.0)))) + 0.08 * hash(floor(vec2(vUv.x * 31.0, 1.0))));
  vec2 lit = floor(vUv * vec2(90.0, 60.0));
  float windows = step(0.82, hash(lit)) * skyline * uCity;
  sky = mix(sky, sky * 0.45, skyline * 0.85) + vec3(1.0, 0.8, 0.5) * windows * 0.8;
  vec2 grid = vec2(vUv.x * 46.0, vUv.y * 3.0);
  vec2 cell = floor(grid);
  float column = hash(vec2(cell.x, 3.0));
  float speed = 0.35 + column * 0.6;
  float y = fract(vUv.y * 1.6 + uTime * speed * 0.18 + column * 7.0);
  float streak = smoothstep(0.09, 0.0, abs(fract(grid.x) - 0.5)) * smoothstep(0.0, 0.08, y) * smoothstep(0.32, 0.1, y);
  vec2 dropCell = floor(vUv * vec2(26.0, 18.0));
  vec2 dropUv = fract(vUv * vec2(26.0, 18.0)) - 0.5;
  float drop = step(0.72, hash(dropCell + floor(uTime * 0.2 + hash(dropCell) * 5.0))) * smoothstep(0.22, 0.05, length(dropUv * vec2(1.0, 0.8)));
  float rain = (streak * step(0.55, column) + drop * 0.7) * uRain;
  vec3 color = sky + vec3(0.75, 0.82, 0.9) * rain * 0.35;
  color = mix(color, color * 0.86 + 0.06, uRain * 0.35);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;
