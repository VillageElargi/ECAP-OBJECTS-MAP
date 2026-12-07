import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { SafeAreaProvider } from "react-native-safe-area-context";
import { PLAN_BACKDROP_COLOR } from "./config";
import { GridCell } from "./utils/grid";
import PlanCanvas from "./components/plan-canvas";
import LockedScreen from "./components/locked-screen";
import PortraitLock from "./components/portrait-lock";
import { connectProp, type PropLanguage } from "./utils/reset-listener";

const GAME_SERVER_URL =
  process.env.EXPO_PUBLIC_GAME_SERVER_URL ?? "http://ecap-server.local:3001";

export default function App() {
  const [selectedCell, setSelectedCell] = useState<GridCell | null>(null);
  // Verrouillé tant que le serveur n'a pas confirmé que tous les matchs de Cinder sont trouvés.
  const [unlocked, setUnlocked] = useState(false);
  const [language, setLanguage] = useState<PropLanguage>("fr");

  const handleSelectCell = useCallback((row: number, col: number) => {
    setSelectedCell({ row, col });
  }, []);

  const resetApp = useCallback(() => {
    setSelectedCell(null);
  }, []);

  // Le reset du Game Master s'ajoute au reset manuel par les coins.
  useEffect(
    () =>
      connectProp({
        url: GAME_SERVER_URL,
        app: "objects-finder",
        onReset: resetApp,
        onState: (state) => {
          setUnlocked(state.cinderSolved === true);
          if (state.language) setLanguage(state.language);
        },
      }).stop,
    [resetApp],
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar hidden />
        <View style={styles.root}>
          <PortraitLock>
            {/* Le plan est chargé dès le lancement, sous l'écran verrouillé : il est visible
                dès le déverrouillage. Les bandeaux sont dessinés dans PlanCanvas, sous le verre bombé. */}
            <View
              style={styles.root}
              pointerEvents={unlocked ? "auto" : "none"}
            >
              <PlanCanvas
                selectedCell={selectedCell}
                onSelectCell={handleSelectCell}
              />
            </View>
            {!unlocked && (
              <View style={StyleSheet.absoluteFill}>
                <LockedScreen language={language} />
              </View>
            )}
          </PortraitLock>
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PLAN_BACKDROP_COLOR,
  },
});
