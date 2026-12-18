export const RECOLOR_PARS = `
uniform vec3 uRecolor;
uniform vec4 uRecolorTint;
uniform vec2 uRecolorRange;
uniform vec2 uRecolorBelow;
uniform vec2 uRecolorSaturationBelow;
uniform float uRecolorGain;
vec3 recolorRgbToHsv(vec3 c) {
  vec4 k = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, k.wz), vec4(c.gb, k.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 recolorHsvToRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
vec3 recolor(vec3 color) {
  vec3 hsv = recolorRgbToHsv(color);
  float weight = smoothstep(uRecolorRange.x, uRecolorRange.y, hsv.y) * (1.0 - smoothstep(uRecolorBelow.x, uRecolorBelow.y, hsv.z)) * (1.0 - smoothstep(uRecolorSaturationBelow.x, uRecolorSaturationBelow.y, hsv.y));
  vec3 turned = recolorHsvToRgb(vec3(fract(hsv.x + uRecolor.x), clamp(hsv.y * uRecolor.y, 0.0, 1.0), hsv.z * uRecolor.z));
  float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
  vec3 tinted = mix(turned, uRecolorTint.rgb * light * uRecolorGain, uRecolorTint.a);
  return mix(color, tinted, weight);
}
`;

export const RECOLOR_FRAGMENT = `
#include <map_fragment>
diffuseColor.rgb = recolor(diffuseColor.rgb);
`;
