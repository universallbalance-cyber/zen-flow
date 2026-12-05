import React, { useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { getStoredToken } from "../data/entitlement";

const BG = "#1a2535";
const CARD = "#223044";
const TEAL = "#2dd4c0";
const TEXT = "#d0dcea";
const MUTED = "#a0b0c8";

export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch (e) {
    return false;
  }
}

// The restore code and its Copy button. Used after payment and in the settings modal.
export function RestoreCodeBox({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const ok = await copyText(code);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2000);
  };
  return (
    <View>
      <Text style={styles.code} selectable>{code}</Text>
      <TouchableOpacity style={styles.copyBtn} onPress={copy} activeOpacity={0.85}>
        <Text style={styles.copyText}>{copied ? "Copied ✓" : "Copy code"}</Text>
      </TouchableOpacity>
      <Text style={styles.note}>
        Save this somewhere safe, like a notes app or password manager. If you ever lose access on
        this device or switch phones, tap "Already purchased? Restore access" and paste it in. Keep it
        private: anyone with the code can unlock the app.
      </Text>
    </View>
  );
}

// Footer link on the Home screen (web only) that shows the saved code.
export default function RestoreCodeLink() {
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState(null);

  if (Platform.OS !== "web") return null;

  const open = async () => {
    setCode(await getStoredToken());
    setVisible(true);
  };

  return (
    <>
      <TouchableOpacity onPress={open} style={styles.link}>
        <Text style={styles.linkText}>Show my restore code</Text>
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.box}>
            <Text style={styles.title}>Your restore code</Text>
            {code ? (
              <RestoreCodeBox code={code} />
            ) : (
              <Text style={styles.note}>No code found on this device.</Text>
            )}
            <TouchableOpacity onPress={() => setVisible(false)} style={styles.closeBtn}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: "center", paddingVertical: 14 },
  linkText: { color: MUTED, fontSize: 12, textDecorationLine: "underline" },
  overlay: { flex: 1, backgroundColor: "#000000a0", alignItems: "center", justifyContent: "center", padding: 20 },
  box: { backgroundColor: CARD, borderRadius: 16, padding: 20, width: "100%", maxWidth: 380 },
  title: { color: TEAL, fontSize: 18, fontWeight: "600", marginBottom: 12, textAlign: "center" },
  code: { color: TEXT, fontSize: 12, backgroundColor: BG, borderRadius: 10, padding: 10, marginBottom: 12 },
  copyBtn: { backgroundColor: TEAL, borderRadius: 50, paddingVertical: 11, alignItems: "center" },
  copyText: { color: "#0e1f2e", fontSize: 14, fontWeight: "600" },
  note: { color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 12 },
  closeBtn: { alignItems: "center", marginTop: 14, paddingVertical: 6 },
  closeText: { color: TEAL, fontSize: 14 },
});
