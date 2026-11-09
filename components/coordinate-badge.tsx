import { View, Text, StyleSheet } from "react-native";

import { columnName, type GridCell } from "../utils/grid";
import { useEffect, useState } from "react";

type Props = {
  selectedCell: GridCell | null;
};

export default function CoordinateBadge({ selectedCell }: Props) {
  const [signal, setSignal] = useState(
    () => Math.floor(Math.random() * 40) + 60,
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setSignal(Math.floor(Math.random() * 40) + 60);
    }, 10_000);

    return () => clearInterval(interval);
  }, []);

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.container}>
        <Text style={styles.text}>Scanning unit 04</Text>
        <Text style={styles.text}>Object detect</Text>
        <Text style={styles.text}>
          X: {selectedCell ? columnName(selectedCell.row) : ""} y:{" "}
          {selectedCell?.col}
        </Text>
        <Text style={styles.text}>Signal strength : {signal}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    bottom: 0,
    width: "100%",
    paddingHorizontal: 30,
    paddingVertical: 30,
  },
  container: {
    width: "100%",
    backgroundColor: "rgba(148, 25, 25, 0.66)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
  },
  text: {
    textTransform: "uppercase",
    fontFamily: "mono",
    color: "#e2d0b4",
  },
});
