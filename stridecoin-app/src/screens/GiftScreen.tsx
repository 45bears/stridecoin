/**
 * StrideCoin — Gift Screen
 * ----------------------
 * "And share" — four meanings, one protocol.
 *
 *   WELCOME  → newcomer receives the gift of arrival
 *   TRIBUTE  → municipality receives the lightest possible civic payment
 *   PAYMENT  → service provider receives local currency for local service
 *   COMMONS  → those who build walkable space receive value from the walking
 *
 * Every gift is:
 *   - Signed (ECDSA P-256)
 *   - Time-limited (expires with the rolling chain — no separate TTL)
 *   - Geo-locked (same fence, sender and receiver)
 *   - Non-replayable (one-time nonce)
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity,
  TextInput, ScrollView, ActivityIndicator, Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";

import {
  loadState, saveState, createGift, redeemGift,
  getBalance, formatFeet, MAX_CHAIN_HEIGHT,
  GiftType, ChainState,
} from "../core/blockchain";
import { DEFAULT_FENCE } from "../hooks/useStrideCoin";

// ─── Gift type definitions ────────────────────────────────────────────────────

interface GiftTypeConfig {
  type: GiftType;
  icon: string;
  label: string;
  description: string;
  placeholder: string;
  openGift: boolean;   // true = no address needed by default
}

const GIFT_TYPES: GiftTypeConfig[] = [
  {
    type: "WELCOME",
    icon: "🤝",
    label: "Welcome",
    description: "A newcomer has arrived. Gift them a floor to stand on.",
    placeholder: "Recipient address (SDC_…)",
    openGift: true,
  },
  {
    type: "TRIBUTE",
    icon: "🏛",
    label: "Tribute",
    description: "Return a portion of your walk to the city that made it possible.",
    placeholder: "Municipality wallet address",
    openGift: false,
  },
  {
    type: "PAYMENT",
    icon: "🛒",
    label: "Payment",
    description: "Pay for goods or services within your city. Local currency, local economy.",
    placeholder: "Merchant address (SDC_…)",
    openGift: false,
  },
  {
    type: "COMMONS",
    icon: "🌳",
    label: "Commons",
    description: "Gift to those who build walkable space — designers, planners, city workers.",
    placeholder: "Recipient address (SDC_…)",
    openGift: true,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function ttlLabel(): string {
  // Gift inherits the rolling chain window (no separate TTL)
  const days = Math.round(MAX_CHAIN_HEIGHT * 10 / (60 * 24));
  return `${days} days`;
}

async function getLocation(): Promise<{ lat: number; lng: number } | null> {
  try {
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: loc.coords.latitude, lng: loc.coords.longitude };
  } catch {
    return null;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

type Tab = "send" | "receive";

export default function GiftScreen() {
  const [tab, setTab]               = useState<Tab>("send");
  const [state, setState]           = useState<ChainState | null>(null);
  const [balance, setBalance]       = useState(0);
  const [selectedType, setSelectedType] = useState<GiftTypeConfig>(GIFT_TYPES[0]);
  const [amount, setAmount]         = useState("");
  const [toAddress, setToAddress]   = useState("");
  const [giftQR, setGiftQR]         = useState<string | null>(null);
  const [scanning, setScanning]     = useState(false);
  const [busy, setBusy]             = useState(false);
  const [feedback, setFeedback]     = useState<{ msg: string; ok: boolean } | null>(null);
  const [cameraPermission, requestCamera] = useCameraPermissions();

  useEffect(() => {
    loadState().then((s) => { setState(s); setBalance(getBalance(s)); });
  }, []);

  // Reset address field when switching gift type
  const selectType = useCallback((cfg: GiftTypeConfig) => {
    setSelectedType(cfg);
    setToAddress("");
    setGiftQR(null);
    setFeedback(null);
  }, []);

  // ── Send ──────────────────────────────────────────────────────────────────

  const handleCreateGift = async () => {
    if (!state) return;
    const parsed = parseInt(amount, 10);
    if (isNaN(parsed) || parsed <= 0) {
      setFeedback({ msg: "Enter a valid amount", ok: false }); return;
    }
    setBusy(true); setFeedback(null);

    const loc = await getLocation();
    if (!loc) { setFeedback({ msg: "Location unavailable", ok: false }); setBusy(false); return; }

    const result = await createGift(
      state, parsed, loc.lat, loc.lng, DEFAULT_FENCE,
      selectedType.type,
      toAddress.trim() || ""
    );

    if (result.error || !result.token) {
      setFeedback({ msg: result.error ?? "Failed", ok: false });
    } else {
      setGiftQR(result.token.raw);
      setFeedback({
        msg: `${selectedType.icon} ${formatFeet(parsed)} ready — expires in ${ttlLabel()}`,
        ok: true,
      });
    }
    setBusy(false);
  };

  // ── Receive ───────────────────────────────────────────────────────────────

  const handleScan = async (raw: string) => {
    if (!state || busy) return;
    setScanning(false); setBusy(true); setFeedback(null);

    const loc = await getLocation();
    if (!loc) { setFeedback({ msg: "Location unavailable", ok: false }); setBusy(false); return; }

    // senderPublicKeyJwk is embedded in the token — no separate extraction needed.
    // verifyGiftToken() handles cross-platform (iOS ↔ Android) verification internally.
    const result = await redeemGift(state, raw, loc.lat, loc.lng, DEFAULT_FENCE);
    if (result.error) {
      setFeedback({ msg: result.error, ok: false });
    } else {
      setState(result.state);
      setBalance(getBalance(result.state));
      await saveState(result.state);
      setFeedback({ msg: `+${formatFeet(result.received)} received`, ok: true });
    }
    setBusy(false);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">

        <Text style={s.heading}>Share</Text>
        <Text style={s.sub}>
          Earn foot to mouth — <Text style={s.subItalic}>and share.</Text>
        </Text>

        {/* Tab */}
        <View style={s.tabs}>
          {(["send", "receive"] as Tab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.tab, tab === t && s.tabActive]}
              onPress={() => { setTab(t); setGiftQR(null); setFeedback(null); }}
            >
              <Text style={[s.tabText, tab === t && s.tabTextActive]}>
                {t === "send" ? "Give" : "Receive"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── SEND / GIVE TAB ── */}
        {tab === "send" && (
          <View>

            {/* Gift type selector */}
            <Text style={s.fieldLabel}>What kind of gift?</Text>
            <View style={s.typeGrid}>
              {GIFT_TYPES.map((cfg) => (
                <TouchableOpacity
                  key={cfg.type}
                  style={[s.typeCard, selectedType.type === cfg.type && s.typeCardActive]}
                  onPress={() => selectType(cfg)}
                >
                  <Text style={s.typeIcon}>{cfg.icon}</Text>
                  <Text style={[s.typeLabel, selectedType.type === cfg.type && s.typeLabelActive]}>
                    {cfg.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Description */}
            <View style={s.descCard}>
              <Text style={s.descIcon}>{selectedType.icon}</Text>
              <View style={s.descBody}>
                <Text style={s.descLabel}>{selectedType.label}</Text>
                <Text style={s.descText}>{selectedType.description}</Text>
              </View>
            </View>

            {/* Meaning detail */}
            <MeaningDetail type={selectedType.type} />

            {/* Balance summary */}
            <View style={s.card}>
              <Row label="Your balance" value={formatFeet(balance)} />
              <Row label="Expires"      value={ttlLabel()} />
            </View>

            {/* Amount */}
            <Text style={s.fieldLabel}>Amount (Feet)</Text>
            <TextInput
              style={s.input}
              keyboardType="number-pad"
              placeholder="Amount in Feet"
              placeholderTextColor={MUTED}
              value={amount}
              onChangeText={setAmount}
              maxLength={5}
            />

            {/* Recipient */}
            <Text style={s.fieldLabel}>{selectedType.placeholder}</Text>
            <TextInput
              style={[s.input, s.mono]}
              placeholder={selectedType.openGift ? "SDC_… or leave blank (open gift)" : "SDC_…"}
              placeholderTextColor={MUTED}
              value={toAddress}
              onChangeText={setToAddress}
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={[s.btn, busy && s.btnOff]}
              onPress={handleCreateGift}
              disabled={busy}
            >
              {busy
                ? <ActivityIndicator color={CREAM} />
                : <Text style={s.btnText}>Create {selectedType.label} token</Text>
              }
            </TouchableOpacity>

            {giftQR && (
              <View style={s.qrBox}>
                <Text style={s.qrLabel}>{selectedType.icon} {selectedType.label} token — share this</Text>
                <Text style={s.qrRaw} selectable numberOfLines={6}>{giftQR}</Text>
                <Text style={s.qrHint}>Expires in {ttlLabel()} · Geo-locked · Signed · Non-replayable</Text>
              </View>
            )}
          </View>
        )}

        {/* ── RECEIVE TAB ── */}
        {tab === "receive" && (
          <View>
            <View style={s.card}>
              <Text style={s.cardBody}>
                Scan a gift token from another StrideCoin wallet.{"\n\n"}
                You must be inside the same geo-fence.
                The gift type, amount, and sender are cryptographically verified.
              </Text>
            </View>
            {!scanning
              ? (
                <TouchableOpacity style={s.btn} onPress={async () => {
                  if (!cameraPermission?.granted) await requestCamera();
                  setScanning(true);
                }}>
                  <Text style={s.btnText}>Scan QR code</Text>
                </TouchableOpacity>
              ) : (
                <View style={s.camera}>
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={({ data }) => handleScan(data)}
                  />
                  <TouchableOpacity style={s.cancelScan} onPress={() => setScanning(false)}>
                    <Text style={s.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )
            }
          </View>
        )}

        {feedback && (
          <Text style={[s.feedback, feedback.ok ? s.feedbackOk : s.feedbackErr]}>
            {feedback.msg}
          </Text>
        )}

        {/* Principles */}
        <View style={s.principles}>
          <Text style={s.principlesTitle}>All gifts</Text>
          <Text style={s.principlesBody}>
            {GIFT_TYPES.map((g) => `${g.icon} ${g.label}: ${g.description}`).join("\n\n")}
          </Text>
          <Text style={[s.principlesBody, { marginTop: 16 }]}>
            Geo-locked · Expires with rolling chain · One-time use
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Meaning Detail ───────────────────────────────────────────────────────────

function MeaningDetail({ type }: { type: GiftType }) {
  const details: Record<GiftType, { thinker: string; idea: string }> = {
    WELCOME: {
      thinker: "Graeber & Wengrow",
      idea: "The freedom to leave requires the assurance of being received. This gift completes that circuit.",
    },
    TRIBUTE: {
      thinker: "Platform theory",
      idea: "Commitment to the platform is commitment to survival. Tribute is the lightest form of civic presence.",
    },
    PAYMENT: {
      thinker: "Silvio Gesell",
      idea: "Money that decays cannot be hoarded — it must circulate. The rolling chain is demurrage by design. Feet earned here, spent here, dissolved here.",
    },
    COMMONS: {
      thinker: "Jan Gehl",
      idea: "Life Between Buildings: the quality of urban space depends on human presence. This gift returns value to those who made the street worth walking.",
    },
  };
  const d = details[type];
  return (
    <View style={s.meaningCard}>
      <Text style={s.meaningThinker}>{d.thinker}</Text>
      <Text style={s.meaningIdea}>{d.idea}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const CREAM   = "#F5F0E8";
const INK     = "#1A1814";
const MUTED   = "#8A847A";
const CARD_BG = "#EFEBE3";
const ACCENT  = "#2D6A4F";
const ERR     = "#C9722A";
const BORDER  = "#D9D4CC";

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: CREAM },
  container: { padding: 24, paddingBottom: 56 },

  heading: { fontSize: 28, fontWeight: "700", color: INK, letterSpacing: -0.8, marginBottom: 4 },
  sub:     { fontSize: 14, color: MUTED, marginBottom: 24 },
  subItalic: { fontStyle: "italic" },

  tabs: { flexDirection: "row", backgroundColor: CARD_BG, borderRadius: 12, padding: 4, marginBottom: 24 },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  tabActive: { backgroundColor: INK },
  tabText: { fontSize: 14, fontWeight: "500", color: MUTED },
  tabTextActive: { color: CREAM },

  fieldLabel: {
    fontSize: 11, color: MUTED, textTransform: "uppercase",
    letterSpacing: 0.8, marginBottom: 8, marginTop: 4,
  },

  // Gift type grid
  typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  typeCard: {
    flex: 1, minWidth: "44%", backgroundColor: CARD_BG,
    borderRadius: 12, padding: 14, alignItems: "center",
    borderWidth: 1.5, borderColor: "transparent",
  },
  typeCardActive: { borderColor: INK, backgroundColor: CREAM },
  typeIcon:  { fontSize: 24, marginBottom: 6 },
  typeLabel: { fontSize: 13, fontWeight: "500", color: MUTED },
  typeLabelActive: { color: INK },

  // Description
  descCard: {
    flexDirection: "row", backgroundColor: CARD_BG,
    borderRadius: 14, padding: 16, marginBottom: 12, alignItems: "flex-start", gap: 12,
  },
  descIcon: { fontSize: 28 },
  descBody: { flex: 1 },
  descLabel: { fontSize: 15, fontWeight: "600", color: INK, marginBottom: 4 },
  descText:  { fontSize: 13, color: MUTED, lineHeight: 20 },

  // Meaning detail
  meaningCard: {
    borderLeftWidth: 3, borderLeftColor: ACCENT,
    paddingLeft: 14, marginBottom: 20,
  },
  meaningThinker: { fontSize: 11, color: ACCENT, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  meaningIdea:    { fontSize: 13, color: MUTED, lineHeight: 20, fontStyle: "italic" },

  card:     { backgroundColor: CARD_BG, borderRadius: 14, padding: 16, marginBottom: 16 },
  cardBody: { fontSize: 14, color: MUTED, lineHeight: 22 },
  row:      { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  rowLabel: { fontSize: 14, color: MUTED },
  rowValue: { fontSize: 14, fontWeight: "600", color: INK },

  input: {
    backgroundColor: CARD_BG, borderRadius: 12, padding: 16,
    fontSize: 16, color: INK, marginBottom: 14,
  },
  mono: { fontFamily: "Courier", fontSize: 13 },

  btn: {
    backgroundColor: INK, borderRadius: 14,
    paddingVertical: 18, alignItems: "center", marginBottom: 16,
  },
  btnOff: { backgroundColor: "#C8C4BC" },
  btnText: { color: CREAM, fontSize: 16, fontWeight: "600" },

  qrBox: { backgroundColor: CARD_BG, borderRadius: 14, padding: 16, marginBottom: 16 },
  qrLabel: { fontSize: 12, color: MUTED, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 10 },
  qrRaw: {
    fontFamily: "Courier", fontSize: 10, color: INK,
    backgroundColor: "#E4DFD8", borderRadius: 8, padding: 10, lineHeight: 16, marginBottom: 8,
  },
  qrHint: { fontSize: 11, color: MUTED },

  camera: { height: 300, borderRadius: 14, overflow: "hidden", marginBottom: 16, position: "relative" },
  cancelScan: {
    position: "absolute", bottom: 14, alignSelf: "center",
    backgroundColor: INK, borderRadius: 99, paddingHorizontal: 24, paddingVertical: 10,
  },
  cancelText: { color: CREAM, fontWeight: "600" },

  feedback:    { textAlign: "center", fontSize: 14, marginBottom: 16, lineHeight: 20 },
  feedbackOk:  { color: ACCENT },
  feedbackErr: { color: ERR },

  principles:      { borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 20, marginTop: 8 },
  principlesTitle: { fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 12 },
  principlesBody:  { fontSize: 13, color: MUTED, lineHeight: 22 },
});
