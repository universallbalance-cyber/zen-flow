import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";

const BG = "#1a2535";
const TEAL = "#2dd4c0";
const TEXT = "#d0dcea";
const MUTED = "#a0b0c8";

// Web only. Returns "ios", "android" or null (desktop, native app, or already installed).
export function installPlatform() {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  try {
    const standalone =
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (standalone) return null;
    const ua = window.navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
    if (/Android/i.test(ua)) return "android";
  } catch (e) {}
  return null;
}

const STEPS = {
  ios: [
    "Open this page in Safari.",
    "Tap the Share button (the square with an arrow pointing up).",
    "Scroll down and tap Add to Home Screen.",
    "Tap Add. Zen Flow now opens from your home screen like an app.",
  ],
  android: [
    "Open this page in Chrome.",
    "Tap the menu (three dots) at the top right.",
    "Tap Add to Home screen or Install app.",
    "Tap Add or Install.",
  ],
};

// Full instructions, shown on the "Thank you" screen after payment.
export function InstallSteps({ afterPurchase }) {
  const platform = installPlatform();
  if (!platform) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Add Zen Flow to your Home Screen</Text>
      {STEPS[platform].map((s, i) => (
        <Text key={i} style={styles.step}>{i + 1}. {s}</Text>
      ))}
      {afterPurchase && (
        <Text style={styles.note}>
          The home-screen app keeps its own saved data. After adding it, open it, tap "Already
          purchased? Restore access", and paste your restore code from above.
        </Text>
      )}
    </View>
  );
}

// Short hint for new visitors on the first screen.
export function InstallHint() {
  const platform = installPlatform();
  if (!platform) return null;
  return (
    <Text style={styles.hint}>
      Tip: add Zen Flow to your Home Screen first ({platform === "ios" ? "Share, then Add to Home Screen" : "browser menu, then Add to Home screen"}),
      then buy inside the app.
    </Text>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: BG, borderRadius: 12, padding: 14, marginTop: 16 },
  title: { color: TEAL, fontSize: 14, fontWeight: "600", marginBottom: 8 },
  step: { color: TEXT, fontSize: 12, lineHeight: 18, marginBottom: 3 },
  note: { color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 8 },
  hint: { color: MUTED, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 16, maxWidth: 320 },
});
