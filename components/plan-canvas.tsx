import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";

import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";

import { useDerivedValue, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  Canvas,
  FilterMode,
  ImageShader,
  MipmapMode,
  Rect,
  Shader,
  Skia,
  useImage,
} from "@shopify/react-native-skia";

import {
  CRT_BULGE,
  GRID_COLOR,
  GRID_COLUMNS,
  GRID_ROWS,
  PLAN_BACKDROP_COLOR,
  SELECTION_FILL_COLOR,
  SELECTION_STROKE_COLOR,
} from "../config";

import {
  INITIAL_CAMERA,
  cellAt,
  fitPlan,
  gridBox,
  visibleBox,
  panCamera,
  screenToScene,
  zoomCamera,
  type Viewport,
} from "../utils/camera";
import type { GridCell } from "../utils/grid";

import { CRT_EFFECT } from "./crt-effect";
import { useHudImage } from "./hud";

type Props = {
  selectedCell: GridCell | null;
  onSelectCell: (row: number, col: number) => void;
};

// Photo intégrée à l'application.
// Aucun sélecteur de fichier ni changement d'image.
const PLAN = require("../assets/plan.webp");

// Lissage de l'image réduite : évite le scintillement des fines rayures du plan.
const PLAN_SAMPLING = {
  filter: FilterMode.Linear,
  mipmap: MipmapMode.Linear,
};

const BACKDROP = Array.from(Skia.Color(PLAN_BACKDROP_COLOR));

export default function PlanCanvas({ selectedCell, onSelectCell }: Props) {
  const image = useImage(PLAN);

  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0 });
  const hud = useHudImage(viewport, selectedCell);

  const plan = useMemo(() => fitPlan(viewport), [viewport]);
  const frame = useMemo(() => visibleBox(plan, viewport), [plan, viewport]);
  const grid = useMemo(() => gridBox(frame), [frame]);

  // Copies lues par les gestes sur le thread UI.
  const viewportValue = useSharedValue(viewport);
  const frameValue = useSharedValue(frame);

  const camera = useSharedValue(INITIAL_CAMERA);
  const panPointers = useSharedValue(0);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;

      // Sans changement de taille, la vue en cours ne doit pas bouger.
      if (width === viewport.width && height === viewport.height) {
        return;
      }

      viewportValue.set({ width, height });
      frameValue.set(visibleBox(fitPlan({ width, height }), { width, height }));
      camera.set(INITIAL_CAMERA);

      setViewport({ width, height });
    },
    [camera, frameValue, viewport, viewportValue],
  );

  // Seule la caméra change pendant les gestes, et sans passer par React.
  const uniforms = useDerivedValue(() => {
    const { x, y, zoom } = camera.get();

    return {
      resolution: [viewport.width, viewport.height],
      bulge: CRT_BULGE,
      camera: [x, y, zoom],
      plan: [plan.x, plan.y, plan.width, plan.height],
      grid: [grid.x, grid.y, grid.width, grid.height],
      cells: [GRID_COLUMNS, GRID_ROWS],
      selected: selectedCell ? [selectedCell.col, selectedCell.row] : [-1, -1],
      backdrop: BACKDROP,
      gridColor: GRID_COLOR,
      selectionFill: SELECTION_FILL_COLOR,
      selectionStroke: SELECTION_STROKE_COLOR,
    };
  });

  // Les gestes n'appliquent que des variations, bornées à chaque image.
  // Rien n'est donc recalculé à la fin du geste, et lever un doigt
  // ne décale pas le plan.

  // Déplacement, à un ou deux doigts.
  const pan = usePanGesture({
    averageTouches: true,
    onActivate: (event) => {
      "worklet";
      panPointers.set(event.numberOfPointers);
    },
    onUpdate: (event) => {
      "worklet";
      // Quand un doigt se pose ou se lève, le point suivi change :
      // cette variation-là ne correspond pas à un déplacement réel.
      if (event.numberOfPointers !== panPointers.get()) {
        panPointers.set(event.numberOfPointers);
        return;
      }

      // Mesuré sous le verre bombé : le plan reste sous le doigt jusqu'aux bords.
      const viewport = viewportValue.get();
      const to = screenToScene(event.x, event.y, viewport);
      const from = screenToScene(
        event.x - event.changeX,
        event.y - event.changeY,
        viewport,
      );

      camera.set(
        panCamera(
          camera.get(),
          to.x - from.x,
          to.y - from.y,
          frameValue.get(),
          viewport,
        ),
      );
    },
  });

  // Zoom à deux doigts, centré sur le point focal.
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      "worklet";
      if (event.numberOfPointers < 2) {
        return;
      }

      const viewport = viewportValue.get();
      const focal = screenToScene(event.focalX, event.focalY, viewport);

      camera.set(
        zoomCamera(
          camera.get(),
          event.scaleChange,
          focal.x,
          focal.y,
          frameValue.get(),
          viewport,
        ),
      );
    },
  });

  // Sélection d'une case.
  const tap = useTapGesture({
    maxDuration: 250,
    maxDistance: 8,
    onActivate: (event) => {
      "worklet";
      if (event.numberOfPointers > 1) {
        return;
      }

      const point = screenToScene(event.x, event.y, viewportValue.get());
      const cell = cellAt(point.x, point.y, camera.get(), frameValue.get());

      if (cell) {
        // Seule la mise à jour React passe sur le thread JS.
        scheduleOnRN(onSelectCell, cell.row, cell.col);
      }
    },
  });

  const moveAndZoom = useSimultaneousGestures(pan, pinch);
  const gestures = useCompetingGestures(tap, moveAndZoom);

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <GestureDetector gesture={gestures}>
        <View style={StyleSheet.absoluteFill}>
          <Canvas style={StyleSheet.absoluteFill}>
            {image && hud && viewport.width > 0 && viewport.height > 0 && (
              <Rect x={0} y={0} width={viewport.width} height={viewport.height}>
                <Shader source={CRT_EFFECT} uniforms={uniforms}>
                  <ImageShader
                    image={image}
                    x={plan.x}
                    y={plan.y}
                    width={plan.width}
                    height={plan.height}
                    fit="fill"
                    sampling={PLAN_SAMPLING}
                  />
                  <ImageShader
                    image={hud}
                    x={0}
                    y={0}
                    width={viewport.width}
                    height={viewport.height}
                    fit="fill"
                    sampling={PLAN_SAMPLING}
                  />
                </Shader>
              </Rect>
            )}
          </Canvas>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: PLAN_BACKDROP_COLOR,
    overflow: "hidden",
  },
});
