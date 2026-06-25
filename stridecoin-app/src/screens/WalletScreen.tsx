/**
 * StrideCoin — Wallet Screen
 * Minimal, purposeful. Every element earns its place.
 */

import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, ScrollView, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useStrideCoin, DEFAULT_COMMUNITY } from "../hooks/useStrideCoin";
import { formatFeet, REGISTERED_DAILY_CAP, SPEND_FULL_KM, SPEND_ZERO_KM } from "../core/blockchain";
import { isBiometricAvailable, activateWallet, getRegistrationStatus } from "../core/biometricIdentity";

// ─── Colors ──────────────────────────────────────────────────────────────────
const CREAM        = "#F5F0E8";
const INK          = "#1A1814";
const MUTED        = "#8A847A";
const ACCENT       = "#2D6A4F";
const ACCENT_LIGHT = "#D8F3DC";
const WARN         = "#C9722A";
const ERR          = "#C9722A";
const CARD_BG      = "#EFEBE3";
const BORDER       = "#D9D4CC";

// ─── Component ────────────────────────────────────────────────────────────────
export default function WalletScreen() {

  const [bioActive, setBioActive] = useState(false);
  const [bioType,   setBioType]   = useState("none");

  useEffect(() => {
    (async () => {
      const { available, type } = await isBiometricAvailable();
      const status = await getRegistrationStatus();
      setBioActive(status.isActive);
      setBioType(available ? type : "none");
    })();
  }, []);

  const {
    loading,
    isInsider,
    insiderStatus,
    steps,
    balance,
    earnedToday,
    progressPct,
    chainHeight,
    maxHeight,
    insideFence,
    lastMint,
    walletAddress,
    claimFeet,
  } = useStrideCoin();

  const handleActivate = async () => {
    const { available } = await isBiometricAvailable();
    if (!available) return;
    const result = await activateWallet(walletAddress, DEFAULT_COMMUNITY.id);
    if (result.success) setBioActive(true);
  };

  const progressAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressPct,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [progressPct]);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!lastMint) return;
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.06, duration: 120, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1,    duration: 120, useNativeDriver: true }),
    ]).start();
  }, [lastMint]);

  if (loading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator color={MUTED} />
      </View>
    );
  }

  const remainingSteps = Math.max(REGISTERED_DAILY_CAP - earnedToday, 0);
  const chainExpirePct = (chainHeight / maxHeight) * 100;
  const initiationDays = insiderStatus?.initiationDays ?? DEFAULT_COMMUNITY.initiationDays;
  const initiationPct  = ((insiderStatus?.consecutiveDays ?? 0) / initiationDays) * 100;
  const canClaim = insideFence && isInsider && remainingSteps > 0;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.container}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Header ── */}
        <View style={s.header}>
          <Text style={s.wordmark}>🦶 StrideCoin</Text>
          <View style={[s.badge, insideFence ? s.badgeIn : s.badgeOut]}>
            <Text style={[s.badgeText, insideFence ? s.badgeTextIn : s.badgeTextOut]}>
              {insideFence ? "In zone" : "Outside zone"}
            </Text>
          </View>
        </View>

        {/* ── Biometric identity ── */}
        <TouchableOpacity
          style={[s.bioBadge, bioActive ? s.bioOn : s.bioOff]}
          onPress={!bioActive ? handleActivate : undefined}
          activeOpacity={bioActive ? 1 : 0.8}
        >
          <Text style={s.bioText}>
            {bioActive
              ? `🔐 Identity verified (${bioType})`
              : "⚠️ Tap to register identity"}
          </Text>
        </TouchableOpacity>

        {/* ── Balance ── */}
        <View style={s.balanceSection}>
          <Text style={s.balanceLabel}>Balance</Text>
          <Animated.Text style={[s.balanceAmount, { transform: [{ scale: pulseAnim }] }]}>
            {formatFeet(Math.round(balance))}
          </Animated.Text>
          <Text style={s.tagline}>Earn foot to mouth.</Text>
        </View>

        {/* ── Community status ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Community</Text>
          {isInsider ? (
            <View style={s.row}>
              <Text style={s.label}>Status</Text>
              <Text style={[s.value, { color: ACCENT }]}>
                🌱 Insider{insiderStatus?.since ? ` · since ${insiderStatus.since}` : ""}
              </Text>
            </View>
          ) : (
            <>
              <View style={s.row}>
                <Text style={s.label}>Status</Text>
                <Text style={s.value}>🚶 Outsider</Text>
              </View>
              <View style={s.row}>
                <Text style={s.label}>Initiation</Text>
                <Text style={s.value}>
                  {insiderStatus?.consecutiveDays ?? 0} / {initiationDays} days
                </Text>
              </View>
              <View style={s.track}>
                <View style={[s.fill, { width: `${Math.min(initiationPct, 100)}%`, backgroundColor: MUTED }]} />
              </View>
              <Text style={s.hint}>
                {insiderStatus?.remainingDays ?? initiationDays} days remaining
                {" · "}walk here daily to become an Insider
              </Text>
            </>
          )}
        </View>

        {/* ── Daily earnings ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Today</Text>
          <View style={s.row}>
            <Text style={s.label}>Steps</Text>
            <Text style={s.value}>{steps.toLocaleString()}</Text>
          </View>
          <View style={s.row}>
            <Text style={s.label}>Earned</Text>
            <Text style={s.value}>{formatFeet(earnedToday)}</Text>
          </View>
          <View style={s.row}>
            <Text style={s.label}>Remaining</Text>
            <Text style={s.value}>{formatFeet(remainingSteps)}</Text>
          </View>
          <View style={s.track}>
            <Animated.View style={[s.fill, {
              width: progressAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ["0%", "100%"],
              }),
            }]} />
          </View>
          <Text style={s.hint}>{Math.round(progressPct)}% of daily cap</Text>
        </View>

        {/* ── Claim button ── */}
        {isInsider ? (
          <TouchableOpacity
            style={[s.claimBtn, !canClaim && s.claimBtnOff]}
            onPress={claimFeet}
            disabled={!canClaim}
            activeOpacity={0.85}
          >
            <Text style={s.claimBtnText}>
              {!insideFence        ? "Outside zone — cannot earn" :
               remainingSteps === 0 ? "Daily cap reached"          :
               "Claim Feet"}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={[s.claimBtn, s.claimBtnOff]}>
            <Text style={s.claimBtnText}>
              Walk {insiderStatus?.remainingDays ?? initiationDays} more days to earn Feet
            </Text>
          </View>
        )}

        {lastMint && (
          <Text style={s.mintFeedback}>{lastMint}</Text>
        )}

        {/* ── Spatial value ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Spatial value</Text>
          <Text style={s.hint}>
            Full value within {SPEND_FULL_KM} km of earn point{"\n"}
            Decays to zero at {SPEND_ZERO_KM} km
          </Text>
        </View>

        {/* ── Chain status ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Chain</Text>
          <View style={s.row}>
            <Text style={s.label}>Height</Text>
            <Text style={s.value}>{chainHeight} / {maxHeight}</Text>
          </View>
          <View style={s.track}>
            <View style={[s.fill, { width: `${chainExpirePct}%`, backgroundColor: WARN }]} />
          </View>
          <Text style={s.hint}>Oldest Feet dissolve when chain is full</Text>
        </View>

        {/* ── Wallet ── */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Wallet</Text>
          <Text style={s.address} numberOfLines={1} ellipsizeMode="middle">
            {walletAddress}
          </Text>
        </View>

        {/* ── Philosophy ── */}
        <View style={s.philosophy}>
          <Text style={s.philosophyText}>
            1 step = 1 Foot · max 8,000 Feet/day{"\n"}
            Decays with distance · dissolves after 30 days{"\n"}
            Not a prescription but a wish — to communities.
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: CREAM },
  scroll:    { flex: 1 },
  container: { padding: 24, paddingBottom: 56 },
  centered:  { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: CREAM },

  header:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  wordmark:    { fontSize: 18, fontWeight: "600", color: INK, letterSpacing: -0.3 },
  badge:       { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1 },
  badgeIn:     { backgroundColor: ACCENT_LIGHT, borderColor: ACCENT },
  badgeOut:    { backgroundColor: "#FDE8D8", borderColor: WARN },
  badgeText:   { fontSize: 12, fontWeight: "500" },
  badgeTextIn: { color: ACCENT },
  badgeTextOut:{ color: WARN },

  bioBadge: { borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7, marginBottom: 24, alignSelf: "flex-start", borderWidth: 1 },
  bioOn:    { backgroundColor: ACCENT_LIGHT, borderColor: ACCENT },
  bioOff:   { backgroundColor: "#FDE8D8", borderColor: ERR },
  bioText:  { fontSize: 12, fontWeight: "500", color: INK },

  balanceSection: { marginBottom: 28, alignItems: "flex-start" },
  balanceLabel:   { fontSize: 11, color: MUTED, marginBottom: 4, letterSpacing: 0.8, textTransform: "uppercase" },
  balanceAmount:  { fontSize: 48, fontWeight: "700", color: INK, letterSpacing: -2, lineHeight: 56 },
  tagline:        { marginTop: 6, fontSize: 13, color: MUTED, fontStyle: "italic" },

  card:        { backgroundColor: CARD_BG, borderRadius: 16, padding: 18, marginBottom: 14 },
  sectionTitle:{ fontSize: 11, color: MUTED, marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.8 },
  row:         { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  label:       { fontSize: 14, color: MUTED },
  value:       { fontSize: 14, fontWeight: "600", color: INK },

  track: { height: 4, backgroundColor: BORDER, borderRadius: 99, marginTop: 4, marginBottom: 6, overflow: "hidden" },
  fill:  { height: "100%", backgroundColor: ACCENT, borderRadius: 99 },
  hint:  { fontSize: 11, color: MUTED, lineHeight: 16 },

  claimBtn:    { backgroundColor: INK, borderRadius: 14, paddingVertical: 18, alignItems: "center", marginBottom: 12 },
  claimBtnOff: { backgroundColor: "#C8C4BC" },
  claimBtnText:{ color: CREAM, fontSize: 16, fontWeight: "600", letterSpacing: -0.2 },
  mintFeedback:{ textAlign: "center", color: ACCENT, fontSize: 14, marginBottom: 18 },

  address: { fontSize: 13, color: MUTED, fontFamily: "Courier", letterSpacing: 0.5 },

  philosophy:     { marginTop: 8, padding: 18, borderTopWidth: 1, borderTopColor: BORDER },
  philosophyText: { fontSize: 12, color: MUTED, lineHeight: 20, textAlign: "center" },
});
