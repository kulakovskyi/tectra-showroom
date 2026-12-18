export const BACKDROP_VERTEX = `
varying vec3 vDirection;
void main() {
  vDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const BACKDROP_FRAGMENT = `
uniform vec3 uTop;
uniform vec3 uBottom;
varying vec3 vDirection;
void main() {
  float t = smoothstep(-0.25, 0.6, vDirection.y);
  vec3 color = mix(uBottom, uTop, t);
  float glow = pow(max(0.0, 1.0 - length(vDirection.xy - vec2(0.0, 0.15)) * 0.9), 3.0) * 0.08;
  gl_FragColor = vec4(color + glow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
