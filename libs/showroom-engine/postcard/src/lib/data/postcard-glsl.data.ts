export const SKY_VERTEX = `
varying vec3 vPosition;
void main() {
  vPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SKY_FRAGMENT = `
uniform vec3 uTop;
uniform vec3 uBottom;
varying vec3 vPosition;
void main() {
  float h = normalize(vPosition).y;
  vec3 color = mix(uBottom, uTop, smoothstep(-0.1, 0.6, h));
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;
