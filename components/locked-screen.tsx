import React from "react";
import { StyleSheet, Text, View } from "react-native";

import type { PropLanguage } from "../utils/reset-listener";

// Affiché tant que tous les matchs de Cinder ne sont pas trouvés.
const MESSAGES: Record<PropLanguage, { title: string; detail: string }> = {
  fr: { title: "ACCÈS VERROUILLÉ", detail: "En attente de déverrouillage" },
  en: { title: "ACCESS LOCKED", detail: "Waiting to be unlocked" },
  de: { title: "ZUGRIFF GESPERRT", detail: "Warten auf Freischaltung" },
  it: { title: "ACCESSO BLOCCATO", detail: "In attesa di sblocco" },
};

type Props = {
  language: PropLanguage;
};

export default function LockedScreen({ language }: Props) {
  const message = MESSAGES[language] ?? MESSAGES.fr;

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <Text style={styles.title}>{message.title}</Text>
      </View>
      <Text style={styles.detail}>{message.detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
    padding: 32,
    backgroundColor: "#120b0b",
  },
  banner: {
    paddingVertical: 18,
    paddingHorizontal: 28,
    backgroundColor: "rgba(148, 25, 25, 0.66)",
  },
  title: {
    color: "#e2d0b4",
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: 4,
    textAlign: "center",
  },
  detail: {
    color: "#e2d0b4",
    opacity: 0.7,
    fontSize: 18,
    letterSpacing: 2,
    textAlign: "center",
  },
});
