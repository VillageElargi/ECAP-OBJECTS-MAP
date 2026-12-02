import {
  CRT_BULGE,
  GRID_COLUMNS,
  GRID_INSET,
  GRID_ROWS,
  MAX_ZOOM,
  MIN_ZOOM,
  PLAN_HEIGHT,
  PLAN_WIDTH,
} from "../config";

export type Viewport = {
  width: number;
  height: number;
};

// Rectangle en pixels d'écran, quand le zoom vaut 1.
export type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Camera = {
  zoom: number;
  x: number;
  y: number;
};

export const INITIAL_CAMERA: Camera = { zoom: MIN_ZOOM, x: 0, y: 0 };

// Le verre bombé déplace ce qu'on voit : retrouve le point de la scène affiché
// sous un doigt. Même calcul que le shader (components/crt-effect.ts).
export function screenToScene(
  screenX: number,
  screenY: number,
  viewport: Viewport,
): { x: number; y: number } {
  "worklet";
  const glassX = (screenX / viewport.width) * 2 - 1;
  const glassY = (screenY / viewport.height) * 2 - 1;
  const factor =
    (1 + CRT_BULGE * (glassX * glassX + glassY * glassY)) / (1 + CRT_BULGE);

  return {
    x: ((glassX * factor + 1) / 2) * viewport.width,
    y: ((glassY * factor + 1) / 2) * viewport.height,
  };
}

// Le plan remplit tout l'écran, centré et sans déformation. Si l'écran n'a pas
// son format, les bords qui dépassent sont rognés (sur la tablette 712×1138 en
// portrait : environ 8 % de chaque côté, uniquement la bordure de papier).
export function fitPlan(viewport: Viewport): Box {
  const scale = Math.max(
    viewport.width / PLAN_WIDTH,
    viewport.height / PLAN_HEIGHT,
  );
  const width = PLAN_WIDTH * scale;
  const height = PLAN_HEIGHT * scale;

  return {
    x: (viewport.width - width) / 2,
    y: (viewport.height - height) / 2,
    width,
    height,
  };
}

// Partie du plan visible à zoom 1 : c'est elle qui borne les déplacements
// et qui porte la grille.
export function visibleBox(plan: Box, viewport: Viewport): Box {
  const x = Math.max(plan.x, 0);
  const y = Math.max(plan.y, 0);

  return {
    x,
    y,
    width: Math.min(plan.x + plan.width, viewport.width) - x,
    height: Math.min(plan.y + plan.height, viewport.height) - y,
  };
}

// Grille légèrement en retrait de la partie visible du plan.
export function gridBox(frame: Box): Box {
  "worklet";
  return {
    x: frame.x + frame.width * GRID_INSET,
    y: frame.y + frame.height * GRID_INSET,
    width: frame.width * (1 - 2 * GRID_INSET),
    height: frame.height * (1 - 2 * GRID_INSET),
  };
}

// Sur un axe : centre le plan s'il est plus petit que l'écran,
// sinon interdit de découvrir ce qui se trouve au-delà de ses bords.
function clampAxis(
  offset: number,
  zoom: number,
  start: number,
  size: number,
  view: number,
): number {
  "worklet";
  if (size * zoom <= view) {
    return (view - size * zoom) / 2 - start * zoom;
  }

  const max = -start * zoom;
  const min = view - (start + size) * zoom;

  return Math.min(max, Math.max(min, offset));
}

export function panCamera(
  camera: Camera,
  deltaX: number,
  deltaY: number,
  plan: Box,
  viewport: Viewport,
): Camera {
  "worklet";
  const { zoom } = camera;

  return {
    zoom,
    x: clampAxis(camera.x + deltaX, zoom, plan.x, plan.width, viewport.width),
    y: clampAxis(camera.y + deltaY, zoom, plan.y, plan.height, viewport.height),
  };
}

// Applique un facteur de zoom autour du point situé sous les doigts.
export function zoomCamera(
  camera: Camera,
  factor: number,
  focalX: number,
  focalY: number,
  plan: Box,
  viewport: Viewport,
): Camera {
  "worklet";
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
  const ratio = zoom / camera.zoom;
  const x = focalX - (focalX - camera.x) * ratio;
  const y = focalY - (focalY - camera.y) * ratio;

  return {
    zoom,
    x: clampAxis(x, zoom, plan.x, plan.width, viewport.width),
    y: clampAxis(y, zoom, plan.y, plan.height, viewport.height),
  };
}

// Case située sous un point de l'écran, ou null hors de la grille.
export function cellAt(
  screenX: number,
  screenY: number,
  camera: Camera,
  plan: Box,
): { row: number; col: number } | null {
  "worklet";
  const grid = gridBox(plan);
  const x = (screenX - camera.x) / camera.zoom;
  const y = (screenY - camera.y) / camera.zoom;

  const col = Math.floor(((x - grid.x) / grid.width) * GRID_COLUMNS);
  const row = Math.floor(((y - grid.y) / grid.height) * GRID_ROWS);

  if (col < 0 || col >= GRID_COLUMNS || row < 0 || row >= GRID_ROWS) {
    return null;
  }

  return { row, col };
}
