import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { PLAN_BACKDROP_COLOR } from "./config";
import { GridCell } from "./utils/grid";
import PlanCanvas from "./components/plan-canvas";
import CoordinateBadge from "./components/coordinate-badge";

export default function App() {
  const [selectedCell, setSelectedCell] = useState<GridCell | null>(null);

  const handleSelectCell = useCallback((row: number, col: number) => {
    setSelectedCell({ row, col });
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar hidden />
        <View style={styles.root}>
          <PlanCanvas
            selectedCell={selectedCell}
            onSelectCell={handleSelectCell}
          />

          <SafeAreaView style={styles.overlay} pointerEvents="box-none">
            <CoordinateBadge selectedCell={selectedCell} />
          </SafeAreaView>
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
  overlay: {
    ...StyleSheet.absoluteFill,
  },
});
