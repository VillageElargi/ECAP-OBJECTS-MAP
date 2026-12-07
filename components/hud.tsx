import React, { useEffect, useState } from "react";
import { PixelRatio } from "react-native";

import {
  Group,
  Rect,
  Text,
  drawAsImage,
  useFont,
  type SkFont,
  type SkImage,
} from "@shopify/react-native-skia";

import type { Viewport } from "../utils/camera";
import { columnName, type GridCell } from "../utils/grid";

// Les bandeaux sont dessinés dans une image, que le shader de l'écran
// cathodique déforme avec le plan. L'image n'est refaite que si son contenu
// change (case sélectionnée, puissance du signal, taille de l'écran).

const BANNER_COLOR = "rgba(148, 25, 25, 0.66)";
const TEXT_COLOR = "#e2d0b4";
const MARGIN = 20;
const PADDING = 10;
const TOP_HEIGHT = 64;
const BOTTOM_HEIGHT = 40;

const LABEL_FONT = require("@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf");
const COORDINATE_FONT = require("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf");

// Le texte est dessiné à la densité réelle de l'écran pour rester net.
const PIXEL_RATIO = PixelRatio.get();

function coordinatesText(cell: GridCell | null): string {
  // Même correspondance que l'ancien bandeau : X = lettre de la ligne,
  // Y = numéro de la colonne.
  return cell ? `X: ${columnName(cell.row)}   Y: ${cell.col}` : "X: —   Y: —";
}

function useSignalStrength(): number {
  const [signal, setSignal] = useState(
    () => Math.floor(Math.random() * 40) + 60,
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setSignal(Math.floor(Math.random() * 40) + 60);
    }, 10_000);

    return () => clearInterval(interval);
  }, []);

  return signal;
}

type BannersProps = {
  viewport: Viewport;
  selectedCell: GridCell | null;
  signal: number;
  label: SkFont;
  coordinate: SkFont;
};

function Banners({
  viewport,
  selectedCell,
  signal,
  label,
  coordinate,
}: BannersProps) {
  const width = viewport.width - 2 * MARGIN;
  const bottomY = viewport.height - MARGIN - BOTTOM_HEIGHT;

  // Libellé centré en haut du bandeau, coordonnées en gros dessous.
  const title = "OBJECT LOCATED";
  const titleWidth = label.measureText(title).width;
  const titleBaseline = MARGIN + PADDING + label.getSize() * 0.75;

  const coordinates = coordinatesText(selectedCell);
  const coordinatesWidth = coordinate.measureText(coordinates).width;
  const coordinatesBaseline = MARGIN + TOP_HEIGHT - PADDING;

  const labelBaseline = (top: number, height: number) =>
    top + height / 2 + label.getSize() * 0.36;

  const status = [
    "SCANNING UNIT 04",
    "OBJECT DETECT",
    `SIGNAL STRENGTH : ${signal}%`,
  ];
  const statusWidths = status.map((text) => label.measureText(text).width);
  const statusX = [
    MARGIN + PADDING,
    MARGIN + (width - statusWidths[1]) / 2,
    MARGIN + width - PADDING - statusWidths[2],
  ];

  return (
    <Group transform={[{ scale: PIXEL_RATIO }]}>
      {/* Bandeau du haut : les coordonnées, mises en avant */}
      <Rect
        x={MARGIN}
        y={MARGIN}
        width={width}
        height={TOP_HEIGHT}
        color={BANNER_COLOR}
      />
      <Text
        x={MARGIN + (width - titleWidth) / 2}
        y={titleBaseline}
        text={title}
        font={label}
        color={TEXT_COLOR}
      />
      <Text
        x={MARGIN + (width - coordinatesWidth) / 2}
        y={coordinatesBaseline}
        text={coordinates}
        font={coordinate}
        color={TEXT_COLOR}
      />

      {/* Bandeau du bas : l'état du scanner */}
      <Rect
        x={MARGIN}
        y={bottomY}
        width={width}
        height={BOTTOM_HEIGHT}
        color={BANNER_COLOR}
      />
      {status.map((text, i) => (
        <Text
          key={text}
          x={statusX[i]}
          y={labelBaseline(bottomY, BOTTOM_HEIGHT)}
          text={text}
          font={label}
          color={TEXT_COLOR}
        />
      ))}
    </Group>
  );
}

// Image des bandeaux, à la taille de l'écran (null tant qu'elle n'est pas prête).
export function useHudImage(
  viewport: Viewport,
  selectedCell: GridCell | null,
): SkImage | null {
  const label = useFont(LABEL_FONT, 14);
  const coordinate = useFont(COORDINATE_FONT, 28);
  const signal = useSignalStrength();
  const [image, setImage] = useState<SkImage | null>(null);

  useEffect(() => {
    if (!label || !coordinate || viewport.width <= 0 || viewport.height <= 0) {
      return;
    }

    let cancelled = false;

    drawAsImage(
      <Banners
        viewport={viewport}
        selectedCell={selectedCell}
        signal={signal}
        label={label}
        coordinate={coordinate}
      />,
      {
        width: Math.round(viewport.width * PIXEL_RATIO),
        height: Math.round(viewport.height * PIXEL_RATIO),
      },
    ).then((next) => {
      if (!cancelled) {
        setImage(next);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [viewport, selectedCell, signal, label, coordinate]);

  return image;
}
