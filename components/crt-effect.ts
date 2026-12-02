import { Skia } from "@shopify/react-native-skia";

const source = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform shader hud;
uniform float2 resolution;
uniform float bulge;
uniform float3 camera;
uniform float4 plan;
uniform float4 grid;
uniform float2 cells;
uniform float2 selected;
uniform float4 backdrop;
uniform float4 gridColor;
uniform float4 selectionFill;
uniform float4 selectionStroke;

const float3 shadow = float3(0.149, 0.055, 0.024);

float distanceToBox(float2 p, float4 box) {
  float2 d = abs(p - box.xy - box.zw * 0.5) - box.zw * 0.5;
  return max(d.x, d.y);
}

half4 main(float2 xy) {
  float2 glass = xy / resolution * 2.0 - 1.0;
  float2 scene = glass * (1.0 + bulge * dot(glass, glass)) / (1.0 + bulge);
  float2 screen = (scene + 1.0) * 0.5 * resolution;

  // Position sur le plan, et largeur d'un pixel d'écran pour lisser les traits.
  float2 p = (screen - camera.xy) / camera.z;
  float aa = 0.5 / camera.z;

  float3 color = backdrop.rgb;
  color = mix(
    color,
    float3(image.eval(p).rgb),
    1.0 - smoothstep(-aa, aa, distanceToBox(p, plan))
  );

  // Traits d'un pixel de large à zoom 1, comme le reste de la scène.
  float2 cell = grid.zw / cells;
  float2 toLine = abs(fract((p - grid.xy) / cell + 0.5) - 0.5) * cell;
  float line = 1.0 - smoothstep(0.5 - aa, 0.5 + aa, min(toLine.x, toLine.y));
  line *= 1.0 - smoothstep(0.5 - aa, 0.5 + aa, distanceToBox(p, grid));
  color = mix(color, gridColor.rgb, gridColor.a * line);

  if (selected.x >= 0.0) {
    float toBox = distanceToBox(p, float4(grid.xy + selected * cell, cell));
    color = mix(
      color,
      selectionFill.rgb,
      selectionFill.a * (1.0 - smoothstep(-aa, aa, toBox))
    );
    color = mix(
      color,
      selectionStroke.rgb,
      selectionStroke.a * (1.0 - smoothstep(1.5 - aa, 1.5 + aa, abs(toBox)))
    );
  }

  // Bandeaux, collés à l'écran : ils passent sous le verre mais pas sous le zoom.
  float4 banners = float4(hud.eval(screen));
  color = color * (1.0 - banners.a) + banners.rgb;

  // Vignette : le coin de l'écran est à 1, le milieu d'un bord à 0.71.
  float corner = length(glass) / 1.41421356;
  color = mix(
    color,
    shadow,
    0.4 * smoothstep(0.72, 0.88, corner) + 0.45 * smoothstep(0.88, 1.0, corner)
  );

  // Angles arrondis du tube, là où le verre ne montre plus l'image.
  float2 pixel = 3.0 / resolution;
  float2 inside = 1.0 - abs(scene);
  float tube = min(
    smoothstep(0.0, pixel.x, inside.x),
    smoothstep(0.0, pixel.y, inside.y)
  );

  return half4(float4(mix(shadow, color, tube), 1.0));
}
`);

if (!source) {
  throw new Error("Le shader de l'écran cathodique n'a pas compilé.");
}

export const CRT_EFFECT = source;
