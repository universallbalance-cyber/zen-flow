import React, { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from "react-native";
import * as Speech from "expo-speech";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PoseImage } from "./PoseImage";

const BG = "#1a2535";
const CARD = "#223044";
const TEAL = "#2dd4c0";
const TEXT = "#d0dcea";
const MUTED = "#a0b0c8";

const HOLD_OPTIONS = [15, 30, 45, 60];

// By default each pose plays once. With "both sides" on, poses held "each side" play twice.
function buildSteps(poses, bothSides) {
  const steps = [];
  poses.forEach((pose) => {
    if (pose.side) {
      steps.push({ pose, side: `${pose.side} side` });
    } else if (bothSides && /each side/i.test(pose.duration || "")) {
      steps.push({ pose, side: "Right side" });
      steps.push({ pose, side: "Left side" });
    } else {
      steps.push({ pose, side: null });
    }
  });
  return steps;
}

const SPEEDS = {
  Normal: { rate: 0.9, pitch: 1.0 },
  Slow: { rate: 0.75, pitch: 1.0 },
  Calm: { rate: 0.7, pitch: 0.9 },
};
const VOICE_PREF_KEY = "zenflow.voice";
// Only these voices are offered (plus the device default). Matches the start of the voice name,
// so "Karen" also matches "Karen (Enhanced)". A voice the phone doesn't have is simply not shown.
const ALLOWED_VOICES = ["Karen", "Daniel"];

function say(text, prefs) {
  try {
    Speech.stop();
    const speed = SPEEDS[(prefs && prefs.speed) || "Normal"] || SPEEDS.Normal;
    const options = { rate: speed.rate, pitch: speed.pitch };
    if (prefs && prefs.voiceId) options.voice = prefs.voiceId;
    Speech.speak(text, options);
  } catch (e) {}
}

// English voices installed on this device, best quality first. Gives up after 2.5s
// so a browser that never reports voices can't hang the screen.
async function loadVoices() {
  try {
    const all = await Promise.race([
      Speech.getAvailableVoicesAsync(),
      new Promise((resolve) => setTimeout(() => resolve([]), 2500)),
    ]);
    const seen = new Set();
    return (all || [])
      .filter((v) => v && /^en/i.test(v.language || ""))
      .filter((v) => ALLOWED_VOICES.some((n) => (v.name || "").toLowerCase().startsWith(n.toLowerCase())))
      .sort((a, b) => (b.quality === "Enhanced") - (a.quality === "Enhanced") || a.name.localeCompare(b.name))
      .filter((v) => (seen.has(v.name) ? false : seen.add(v.name)))
      .slice(0, 14);
  } catch (e) {
    return [];
  }
}

function labelFor(step) {
  return step.side ? `${step.pose.name}, ${step.side}` : step.pose.name;
}

export default function SequencePlayer({ visible, title, poses, onClose }) {
  const [stage, setStage] = useState("ready"); // ready | playing | done
  const [holdSeconds, setHoldSeconds] = useState(30);
  const [voiceOn, setVoiceOn] = useState(true);
  const [bothSides, setBothSides] = useState(false);
  const [voices, setVoices] = useState([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [voiceId, setVoiceId] = useState(null); // null = device default
  const [speed, setSpeed] = useState("Normal");
  const prefs = { voiceId, speed };
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(30);
  const [paused, setPaused] = useState(false);

  const steps = buildSteps(poses || [], bothSides);
  const step = steps[index];

  // Reset whenever the player is opened.
  useEffect(() => {
    if (visible) {
      setStage("ready");
      setIndex(0);
      setPaused(false);
      setVoicesLoaded(false);
      loadVoices().then((list) => { setVoices(list); setVoicesLoaded(true); });
      AsyncStorage.getItem(VOICE_PREF_KEY).then((raw) => {
        try {
          const saved = raw ? JSON.parse(raw) : null;
          if (saved) {
            setVoiceId(saved.voiceId || null);
            if (SPEEDS[saved.speed]) setSpeed(saved.speed);
          }
        } catch (e) {}
      }).catch(() => {});
    } else {
      try { Speech.stop(); } catch (e) {}
    }
  }, [visible]);

  // A previously saved voice that is no longer offered falls back to the device default.
  useEffect(() => {
    if (voicesLoaded && voiceId && !voices.some((v) => v.identifier === voiceId)) {
      setVoiceId(null);
      AsyncStorage.setItem(VOICE_PREF_KEY, JSON.stringify({ voiceId: null, speed })).catch(() => {});
    }
  }, [voicesLoaded, voices, voiceId]);

  // Countdown. One tick per second while playing.
  useEffect(() => {
    if (stage !== "playing" || paused) return;
    if (remaining <= 0) {
      goTo(index + 1);
      return;
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, paused, remaining]);

  const goTo = (next) => {
    if (next >= steps.length) {
      setStage("done");
      if (voiceOn) say("Sequence complete. Namaste.", prefs);
      return;
    }
    const target = Math.max(0, next);
    setIndex(target);
    setRemaining(holdSeconds);
    if (voiceOn) say(labelFor(steps[target]), prefs);
  };

  const start = () => {
    setStage("playing");
    setIndex(0);
    setRemaining(holdSeconds);
    setPaused(false);
    // Speak straight from the tap so mobile browsers allow audio.
    if (voiceOn) say(`Let's begin. ${labelFor(steps[0])}`, prefs);
  };

  const savePrefs = (next) => {
    AsyncStorage.setItem(VOICE_PREF_KEY, JSON.stringify(next)).catch(() => {});
  };
  const pickVoice = (id) => {
    setVoiceId(id);
    savePrefs({ voiceId: id, speed });
    say("Welcome to Zen Flow. Breathe in, breathe out.", { voiceId: id, speed });
  };
  const pickSpeed = (name) => {
    setSpeed(name);
    savePrefs({ voiceId, speed: name });
    say("Welcome to Zen Flow. Breathe in, breathe out.", { voiceId, speed: name });
  };

  const toggleVoice = () => {
    if (voiceOn) {
      try { Speech.stop(); } catch (e) {}
    }
    setVoiceOn(!voiceOn);
  };

  const close = () => {
    try { Speech.stop(); } catch (e) {}
    onClose();
  };

  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={close} style={styles.topBtn}>
            <Text style={styles.topBtnText}>✕ Close</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleVoice} style={styles.topBtn}>
            <Text style={styles.topBtnText}>{voiceOn ? "🔊 Voice on" : "🔇 Voice off"}</Text>
          </TouchableOpacity>
        </View>

        {stage === "ready" && (
          <ScrollView contentContainerStyle={styles.readyScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{title || "Your Sequence"}</Text>
            <Text style={styles.meta}>
              {steps.length} step{steps.length !== 1 ? "s" : ""} · {fmt(steps.length * holdSeconds)} total
            </Text>
            <Text style={styles.label}>Hold each pose for</Text>
            <View style={styles.holdRow}>
              {HOLD_OPTIONS.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.holdChip, holdSeconds === s && styles.holdChipActive]}
                  onPress={() => setHoldSeconds(s)}
                >
                  <Text style={[styles.holdText, holdSeconds === s && styles.holdTextActive]}>{s}s</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.sideToggle} onPress={() => setBothSides(!bothSides)}>
              <Text style={styles.sideToggleText}>{bothSides ? "☑" : "☐"} Both sides for one-sided poses with no side chosen</Text>
            </TouchableOpacity>
            <Text style={styles.label}>Voice speed</Text>
            <View style={styles.holdRow}>
              {Object.keys(SPEEDS).map((name) => (
                <TouchableOpacity
                  key={name}
                  style={[styles.holdChip, speed === name && styles.holdChipActive]}
                  onPress={() => pickSpeed(name)}
                >
                  <Text style={[styles.holdText, speed === name && styles.holdTextActive]}>{name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Voice (tap one to hear it)</Text>
            <View style={styles.voiceWrap}>
              <TouchableOpacity
                style={[styles.holdChip, voiceId === null && styles.holdChipActive]}
                onPress={() => pickVoice(null)}
              >
                <Text style={[styles.holdText, voiceId === null && styles.holdTextActive]}>Default</Text>
              </TouchableOpacity>
              {voices.map((v) => (
                <TouchableOpacity
                  key={v.identifier}
                  style={[styles.holdChip, voiceId === v.identifier && styles.holdChipActive]}
                  onPress={() => pickVoice(v.identifier)}
                >
                  <Text style={[styles.holdText, voiceId === v.identifier && styles.holdTextActive]}>
                    {v.name}{v.quality === "Enhanced" ? " ★" : ""}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.startBtn} onPress={start} activeOpacity={0.85}>
              <Text style={styles.startText}>▶ Start</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {stage === "playing" && step && (
          <View style={styles.center}>
            <Text style={styles.progress}>
              {index + 1} of {steps.length}
            </Text>
            <View style={styles.imageWrap}>
              <PoseImage poseId={step.pose.id} size={260} />
            </View>
            <Text style={styles.poseName}>{step.pose.name}</Text>
            <Text style={styles.sanskrit}>{step.pose.sanskrit}</Text>
            <Text style={styles.side}>{step.side || " "}</Text>
            <Text style={styles.timer}>{fmt(Math.max(remaining, 0))}</Text>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${((index + 1) / steps.length) * 100}%` }]} />
            </View>
            <View style={styles.controls}>
              <TouchableOpacity style={styles.ctrlBtn} onPress={() => goTo(index - 1)} disabled={index === 0}>
                <Text style={[styles.ctrlText, index === 0 && { opacity: 0.3 }]}>⏮ Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pauseBtn} onPress={() => setPaused(!paused)}>
                <Text style={styles.pauseText}>{paused ? "▶ Resume" : "⏸ Pause"}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ctrlBtn} onPress={() => goTo(index + 1)}>
                <Text style={styles.ctrlText}>Next ⏭</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {stage === "done" && (
          <View style={styles.center}>
            <Text style={styles.doneEmoji}>🪷</Text>
            <Text style={styles.title}>Namaste</Text>
            <Text style={styles.meta}>Sequence complete</Text>
            <TouchableOpacity style={styles.startBtn} onPress={start} activeOpacity={0.85}>
              <Text style={styles.startText}>↻ Play again</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={close} style={{ marginTop: 16 }}>
              <Text style={styles.topBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  topRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12 },
  topBtn: { paddingVertical: 8, paddingHorizontal: 4 },
  topBtnText: { color: MUTED, fontSize: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  title: { color: TEAL, fontSize: 28, fontWeight: "600", textAlign: "center" },
  meta: { color: MUTED, fontSize: 14, marginTop: 6, marginBottom: 24 },
  label: { color: TEXT, fontSize: 14, marginBottom: 10 },
  holdRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10, marginBottom: 20 },
  voiceWrap: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginBottom: 24, maxWidth: 360 },
  readyScroll: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, paddingVertical: 24 },
  sideToggle: { marginBottom: 28, paddingVertical: 6 },
  sideToggleText: { color: TEXT, fontSize: 14 },
  holdChip: { backgroundColor: CARD, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  holdChipActive: { backgroundColor: TEAL },
  holdText: { color: MUTED, fontSize: 14 },
  holdTextActive: { color: "#0e1f2e", fontWeight: "600" },
  startBtn: { backgroundColor: TEAL, borderRadius: 50, paddingVertical: 14, paddingHorizontal: 48 },
  startText: { color: "#0e1f2e", fontSize: 17, fontWeight: "600" },
  progress: { color: MUTED, fontSize: 13, marginBottom: 10 },
  imageWrap: { width: "100%", maxWidth: 340 },
  poseName: { color: TEAL, fontSize: 26, fontWeight: "600", marginTop: 16, textAlign: "center" },
  sanskrit: { color: MUTED, fontSize: 14, fontStyle: "italic", marginTop: 2 },
  side: { color: TEXT, fontSize: 16, marginTop: 6, minHeight: 22 },
  timer: { color: TEXT, fontSize: 56, fontWeight: "300", marginTop: 12 },
  bar: { width: "100%", maxWidth: 340, height: 4, backgroundColor: CARD, borderRadius: 2, marginTop: 8, overflow: "hidden" },
  barFill: { height: 4, backgroundColor: TEAL },
  controls: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 24 },
  ctrlBtn: { paddingVertical: 12, paddingHorizontal: 10 },
  ctrlText: { color: TEXT, fontSize: 15 },
  pauseBtn: { borderWidth: 1.5, borderColor: TEAL, borderRadius: 50, paddingVertical: 12, paddingHorizontal: 28 },
  pauseText: { color: TEAL, fontSize: 16, fontWeight: "500" },
  doneEmoji: { fontSize: 56, marginBottom: 8 },
});
