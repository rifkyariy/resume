import { Effect, EffectAttribute } from 'postprocessing'
import { wrapEffect } from '@react-three/postprocessing'
import * as THREE from 'three'

// Comic-print look: stepped (cel) shading, halftone dots in the shadows, ink outlines,
// and colour misregistration toward the frame edges in place of lens blur.
const frag = /* glsl */ `
uniform float misreg;   // RGB plate offset at the frame edge (uv units)
uniform float dotSize;  // halftone cell in pixels
uniform float bands;    // shading steps
uniform float ink;      // outline strength
uniform vec3 dotColor;  // halftone ink colour (multiplied)
uniform vec3 tint;      // colour pushed into the shadows
uniform float sat;      // saturation

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // misregistration: red and blue plates slide apart, more the further from centre
  vec2 off = (uv - 0.5) * misreg;
  vec3 c = vec3(texture2D(inputBuffer, uv + off).r, inputColor.g, texture2D(inputBuffer, uv - off).b);

  // stepped shading: quantise brightness, keep hue
  float l = lum(c);
  float q = floor(l * bands + 0.5) / bands;
  c *= q / max(l, 1e-3);
  // punchier comic saturation
  c = mix(vec3(lum(c)), c, sat);
  c = mix(c * tint, c, smoothstep(0.1, 0.8, l));

  // halftone: rotated dot grid, dots grow in the darker bands
  vec2 p = gl_FragCoord.xy;
  float a = 0.785;
  vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * p / dotSize;
  float d = length(fract(r) - 0.5);
  float radius = 0.55 * smoothstep(0.55, 0.05, l);
  float dotMask = 1.0 - smoothstep(radius - 0.06, radius + 0.06, d);
  c = mix(c, c * dotColor, dotMask * 0.75);

  // ink lines: Sobel on luminance
  vec2 t = texelSize;
  float tl = lum(texture2D(inputBuffer, uv + t * vec2(-1, 1)).rgb);
  float tc = lum(texture2D(inputBuffer, uv + t * vec2(0, 1)).rgb);
  float tr = lum(texture2D(inputBuffer, uv + t * vec2(1, 1)).rgb);
  float ml = lum(texture2D(inputBuffer, uv + t * vec2(-1, 0)).rgb);
  float mr = lum(texture2D(inputBuffer, uv + t * vec2(1, 0)).rgb);
  float bl = lum(texture2D(inputBuffer, uv + t * vec2(-1, -1)).rgb);
  float bc = lum(texture2D(inputBuffer, uv + t * vec2(0, -1)).rgb);
  float br = lum(texture2D(inputBuffer, uv + t * vec2(1, -1)).rgb);
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -bl - 2.0 * bc - br + tl + 2.0 * tc + tr;
  float edge = smoothstep(0.12, 0.35, length(vec2(gx, gy)));
  c = mix(c, vec3(0.05, 0.03, 0.08), edge * ink);

  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}`

class SpiderVerseEffect extends Effect {
  constructor({ misreg = 0.012, dotSize = 5, bands = 4, ink = 0.85, dotColor = [0.35, 0.25, 0.55], tint = [1, 1, 1], sat = 1.35 } = {}) {
    super('SpiderVerse', frag, {
      attributes: EffectAttribute.CONVOLUTION, // samples neighbours: keep in its own pass so FocusBlur sees its output
      uniforms: new Map<string, THREE.Uniform>([
        ['misreg', new THREE.Uniform(misreg)],
        ['dotSize', new THREE.Uniform(dotSize)],
        ['bands', new THREE.Uniform(bands)],
        ['ink', new THREE.Uniform(ink)],
        ['dotColor', new THREE.Uniform(new THREE.Vector3(...dotColor))],
        ['tint', new THREE.Uniform(new THREE.Vector3(...tint))],
        ['sat', new THREE.Uniform(sat)],
      ]),
    })
  }
}

export const SpiderVerse = wrapEffect(SpiderVerseEffect)

// Brainstorm looks, picked with ?style=1..5 in the URL
export const SV_PRESETS = [
  { name: 'Miles', misreg: 0.012, dotSize: 5, bands: 4, ink: 0.85, dotColor: [0.35, 0.25, 0.55], tint: [1, 1, 1], sat: 1.35 },
  { name: 'Bold ink', misreg: 0.006, dotSize: 7, bands: 3, ink: 1, dotColor: [0.15, 0.12, 0.2], tint: [0.9, 0.85, 1], sat: 1.5 },
  { name: 'Neon night', misreg: 0.028, dotSize: 4, bands: 4, ink: 0.9, dotColor: [0.6, 0.1, 0.7], tint: [0.45, 0.35, 1.1], sat: 1.7 },
  { name: 'Pastel', misreg: 0.008, dotSize: 3.5, bands: 6, ink: 0.4, dotColor: [1, 0.55, 0.8], tint: [0.8, 1, 1.15], sat: 1.1 },
  { name: 'Newsprint', misreg: 0.004, dotSize: 8, bands: 2, ink: 1, dotColor: [0.1, 0.1, 0.1], tint: [1.05, 0.95, 0.75], sat: 0.55 },
]
export const SV_STYLE = SV_PRESETS[Math.min(4, Math.max(0, +(new URLSearchParams(location.search).get('style') || 4) - 1))]

// Final-pass blur, masked to out-of-focus stickers (mask rendered by Stickers.tsx). Runs after the comic shader,
// so a blurred sticker looks like a soft, out-of-focus sticker rather than a posterised blob.
const blurFrag = /* glsl */ `
uniform sampler2D focusMask;
uniform float radius;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float m = clamp(texture2D(focusMask, uv).r, 0.0, 1.0);
  if (m < 0.01) { outputColor = inputColor; return; }
  vec3 acc = vec3(0.0); float wsum = 0.0;
  for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
    vec2 o = vec2(float(x), float(y));
    float w = exp(-dot(o, o) / 8.0);
    acc += texture2D(inputBuffer, uv + o * texelSize * radius).rgb * w; wsum += w;
  }
  outputColor = vec4(mix(inputColor.rgb, acc / wsum, m), inputColor.a);
}`
class FocusBlurEffect extends Effect {
  constructor({ mask, radius = 2.2 }: { mask?: THREE.Texture; radius?: number } = {}) {
    super('FocusBlur', blurFrag, { attributes: EffectAttribute.CONVOLUTION, uniforms: new Map<string, THREE.Uniform>([['focusMask', new THREE.Uniform(mask)], ['radius', new THREE.Uniform(radius)]]) })
  }
}
export const FocusBlur = wrapEffect(FocusBlurEffect)
