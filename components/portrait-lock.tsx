import React, { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";

import * as ScreenOrientation from "expo-screen-orientation";

const { Orientation, OrientationLock } = ScreenOrientation;

// Angle à appliquer à l'affichage pour qu'il reste en portrait par rapport à
// la tablette, quelle que soit la façon dont le système a tourné la fenêtre.
// Android tourne l'image dans le sens inverse de la tablette : on compense.
function counterRotation(
  orientation: ScreenOrientation.Orientation,
  windowIsLandscape: boolean,
): number {
  if (windowIsLandscape) {
    // Orientation inconnue (tablette à plat, web) : on choisit un sens.
    return orientation === Orientation.LANDSCAPE_LEFT ? 90 : -90;
  }

  return orientation === Orientation.PORTRAIT_DOWN ? 180 : 0;
}

type Props = {
  children: ReactNode;
};

// Garde l'application en portrait.
// 1. Demande au système de verrouiller le portrait.
// 2. Si le système tourne quand même la fenêtre (Android 16 ignore ce verrou
//    sur les tablettes), tourne l'affichage dans l'autre sens.
export default function PortraitLock({ children }: Props) {
  const { width, height } = useWindowDimensions();
  const [orientation, setOrientation] = useState(Orientation.PORTRAIT_UP);

  useEffect(() => {
    ScreenOrientation.lockAsync(OrientationLock.PORTRAIT_UP).catch(() => {});

    ScreenOrientation.getOrientationAsync()
      .then(setOrientation)
      .catch(() => {});

    const subscription = ScreenOrientation.addOrientationChangeListener(
      (event) => setOrientation(event.orientationInfo.orientation),
    );

    return () => subscription.remove();
  }, []);

  const rotation = counterRotation(orientation, width > height);
  const quarterTurn = rotation === 90 || rotation === -90;

  // Pendant un quart de tour, la zone d'affichage garde le format portrait
  // (largeur et hauteur échangées), centrée dans la fenêtre paysage.
  const portraitWidth = quarterTurn ? height : width;
  const portraitHeight = quarterTurn ? width : height;

  return (
    <View style={styles.window}>
      <View
        style={{
          position: "absolute",
          width: portraitWidth,
          height: portraitHeight,
          left: (width - portraitWidth) / 2,
          top: (height - portraitHeight) / 2,
          transform: [{ rotate: `${rotation}deg` }],
        }}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    flex: 1,
    overflow: "hidden",
  },
});
