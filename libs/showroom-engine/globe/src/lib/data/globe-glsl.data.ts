export const EARTH_VERTEX = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const EARTH_FRAGMENT = `
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform vec3 uSun;
uniform float uLights;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec3 normal = normalize(vNormal);
  float sun = dot(normal, uSun);
  float day = smoothstep(-0.12, 0.22, sun);
  vec3 dayColor = texture2D(uDay, vUv).rgb;
  vec3 nightColor = texture2D(uNight, vUv).rgb;
  float water = smoothstep(0.02, 0.12, dayColor.b - max(dayColor.r, dayColor.g) * 0.85);
  vec3 lit = dayColor * (0.25 + 0.95 * max(sun, 0.0));
  float glint = pow(max(dot(reflect(-uSun, normal), vView), 0.0), 38.0) * water * day;
  lit += vec3(1.0, 0.92, 0.8) * glint * 0.65;
  vec3 city = pow(nightColor, vec3(1.6)) * vec3(1.6, 1.15, 0.7) * 2.4 * uLights;
  vec3 color = mix(city + dayColor * 0.02, lit, day);
  float dusk = smoothstep(0.16, 0.0, abs(sun)) * 0.14;
  color += vec3(1.0, 0.5, 0.25) * dusk * day;
  float rim = pow(1.0 - max(dot(normal, vView), 0.0), 3.0);
  color += vec3(0.35, 0.6, 1.0) * rim * (0.15 + 0.6 * day);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const CLOUD_FRAGMENT = `
uniform vec3 uSun;
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 6; i++) {
    value += amplitude * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amplitude *= 0.5;
  }
  return value;
}
void main() {
  vec3 normal = normalize(vNormal);
  vec3 p = normal * 3.2 + vec3(uTime * 0.004, 0.0, uTime * 0.002);
  float band = 0.55 + 0.45 * cos(asin(normal.y) * 3.0);
  float warp = fbm(p + fbm(p * 1.7) * 1.4);
  float cover = smoothstep(0.5 - band * 0.06, 0.78, warp);
  float sun = dot(normal, uSun);
  float light = smoothstep(-0.15, 0.3, sun);
  vec3 color = mix(vec3(0.06, 0.07, 0.1), vec3(1.0, 0.98, 0.95), light);
  color = mix(color, vec3(1.0, 0.7, 0.5), smoothstep(0.18, 0.0, abs(sun)) * 0.25 * light);
  gl_FragColor = vec4(color, cover * (0.25 + 0.6 * light) * 0.92);
  #include <colorspace_fragment>
}
`;

export const ATMOSPHERE_FRAGMENT = `
uniform vec3 uSun;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec3 normal = normalize(vNormal);
  float edge = pow(1.0 - abs(dot(normal, vView)), 2.4);
  float light = smoothstep(-0.4, 0.5, dot(normal, uSun));
  vec3 color = mix(vec3(0.1, 0.2, 0.55), vec3(0.4, 0.7, 1.0), light);
  gl_FragColor = vec4(color, edge * (0.25 + 0.75 * light));
  #include <colorspace_fragment>
}
`;
