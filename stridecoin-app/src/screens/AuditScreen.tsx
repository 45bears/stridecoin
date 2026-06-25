/**
 * StrideCoin — Audit Screen
 * -----------------------
 * Every Foot in circulation was walked into existence.
 * No authority issued these Feet. No authority can create more.
 *
 * This screen also shows how Feet have been shared —
 * the four meanings of "and share" in numbers.
 */

import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  auditReport, giftBreakdown,
  AuditReport, GiftBreakdown,
  formatFeet, loadState,
} from "../core/blockchain";

const DEMO_POPULATION = 300_000;

const CREAM   = "#F5F0E8";
const INK     = "#1A1814";
const MUTED   = "#8A847A";
const CARD_BG = "#EFEBE3";
const ACCENT  = "#2D6A4F";
const WARN    = "#C9722A";
const BORDER  = "#D9D4CC";

export default function AuditScreen() {
  const [report, setReport]   = useState<AuditReport | null>(null);
  const [gifts, setGifts]     = useState<GiftBreakdown | null>(null);

  const refresh = async () => {
    const state = await loadState();
    setReport(auditReport(state, DEMO_POPULATION));
    setGifts(giftBreakdown(state));
  };

  useEffect(() => { refresh(); }, []);

  if (!report || !gifts) return null;

  const supplyPct = (report.supplyRatio * 100).toFixed(4);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>

        <Text style={s.heading}>Monetary audit</Text>
        <Text style={s.sub}>
          Earn foot to mouth — every Foot in circulation was walked into existence.
          No authority issued these Feet. No authority can create more.
        </Text>

        {/* Active supply */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Active supply</Text>
          <Text style={s.heroNumber}>{formatFeet(Math.round(report.activeSupply))}</Text>
          <Text style={s.heroSub}>currently in circulation within the chain window</Text>
        </View>

        {/* Dissolved */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Dissolved (expired)</Text>
          <Text style={[s.heroNumber, { color: WARN }]}>
            {formatFeet(Math.round(report.dissolvedSupply))}
          </Text>
          <Text style={s.heroSub}>
            Feet that expired when blocks rolled off.
            Not lost — never hoarded. The self-correcting supply.
          </Text>
        </View>

        {/* Lifetime */}
        <View style={s.card}>
          <Row label="Lifetime minted"    value={formatFeet(Math.round(report.lifetimeMinted))} />
          <Row label="Avg issuance/block" value={`${report.avgIssuancePerBlock.toFixed(1)} Feet`} />
          <Row label="Chain height"       value={`${report.chainHeight} / ${report.maxChainHeight}`} />
          <View style={s.bar}><View style={[s.barFill, { width: `${(report.chainHeight / report.maxChainHeight) * 100}%` }]} /></View>
          <Text style={s.barLabel}>Chain window fullness</Text>
        </View>

        {/* Constitutional ceiling */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Constitutional ceiling</Text>
          <Row label="Population"       value={DEMO_POPULATION.toLocaleString()} />
          <Row label="Max possible"     value={formatFeet(report.populationCeiling)} />
          <View style={s.bar}>
            <View style={[s.barFill, { width: `${Math.min(report.supplyRatio * 100, 100)}%`, backgroundColor: ACCENT }]} />
          </View>
          <Text style={s.barLabel}>{supplyPct}% of biological ceiling in circulation</Text>
          <Text style={s.constitutional}>
            This ceiling is set by human biology, not by legislation.
            No central bank. No quantitative easing. No exceptions.
          </Text>
        </View>

        {/* Gift breakdown — the four meanings of "and share" */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>How Feet were shared</Text>
          <Text style={s.giftIntro}>
            "And share" — four social acts, one protocol.
          </Text>

          <GiftRow
            icon="🤝" label="Welcome"
            value={gifts.welcome}
            desc="To newcomers — Graeber's assurance of being received"
          />
          <GiftRow
            icon="🏛" label="Tribute"
            value={gifts.tribute}
            desc="To the community — platform commitment: show up and sustain the shared space"
          />
          <GiftRow
            icon="🛒" label="Payment"
            value={gifts.payment}
            desc="To service providers — Gesell's demurrage: money that dissolves must circulate"
          />
          <GiftRow
            icon="🌳" label="Commons"
            value={gifts.commons}
            desc="To builders of walkable space — Gehl's Life Between Buildings"
          />

          <View style={s.divider} />
          <Row
            label="Total shared"
            value={formatFeet(gifts.welcome + gifts.tribute + gifts.payment + gifts.commons)}
          />
        </View>

        <TouchableOpacity style={s.refreshBtn} onPress={refresh}>
          <Text style={s.refreshText}>Refresh audit</Text>
        </TouchableOpacity>

        <Text style={s.footnote}>
          Earn foot to mouth.{"\n"}
          The Fed prints money. StrideCoin walks it into existence.{"\n"}
          Ceiling: {DEMO_POPULATION.toLocaleString()} people × 8,000 Feet/day.{"\n"}
          8,000 steps = health-promoting daily walk (Paluch et al., JAMA, 2021).{"\n"}
          Immutable. Auditable. Biological.
        </Text>

      </ScrollView>
    </SafeAreaView>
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

function GiftRow({ icon, label, value, desc }: {
  icon: string; label: string; value: number; desc: string;
}) {
  return (
    <View style={s.giftRow}>
      <Text style={s.giftIcon}>{icon}</Text>
      <View style={s.giftBody}>
        <View style={s.giftTop}>
          <Text style={s.giftLabel}>{label}</Text>
          <Text style={s.giftValue}>{formatFeet(Math.round(value))}</Text>
        </View>
        <Text style={s.giftDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: CREAM },
  container: { padding: 24, paddingBottom: 56 },

  heading: { fontSize: 26, fontWeight: "700", color: INK, letterSpacing: -0.8, marginBottom: 8 },
  sub:     { fontSize: 13, color: MUTED, lineHeight: 20, marginBottom: 28 },

  card:     { backgroundColor: CARD_BG, borderRadius: 16, padding: 18, marginBottom: 16 },
  sectionTitle: { fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 },
  heroNumber: { fontSize: 36, fontWeight: "700", color: INK, letterSpacing: -1 },
  heroSub:    { fontSize: 12, color: MUTED, marginTop: 6, lineHeight: 18 },

  row:      { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  rowLabel: { fontSize: 14, color: MUTED },
  rowValue: { fontSize: 14, fontWeight: "600", color: INK },

  bar:     { height: 4, backgroundColor: BORDER, borderRadius: 99, overflow: "hidden", marginTop: 4, marginBottom: 6 },
  barFill: { height: "100%", backgroundColor: WARN, borderRadius: 99 },
  barLabel: { fontSize: 11, color: MUTED },

  constitutional: { fontSize: 12, color: ACCENT, lineHeight: 18, marginTop: 10, fontStyle: "italic" },

  // Gift breakdown
  giftIntro: { fontSize: 13, color: MUTED, fontStyle: "italic", marginBottom: 16, lineHeight: 20 },
  giftRow:   { flexDirection: "row", gap: 12, marginBottom: 16, alignItems: "flex-start" },
  giftIcon:  { fontSize: 22, marginTop: 2 },
  giftBody:  { flex: 1 },
  giftTop:   { flexDirection: "row", justifyContent: "space-between", marginBottom: 3 },
  giftLabel: { fontSize: 14, fontWeight: "600", color: INK },
  giftValue: { fontSize: 14, fontWeight: "600", color: ACCENT },
  giftDesc:  { fontSize: 12, color: MUTED, lineHeight: 18 },
  divider:   { height: 1, backgroundColor: BORDER, marginBottom: 12 },

  refreshBtn: {
    borderWidth: 1, borderColor: INK, borderRadius: 12,
    paddingVertical: 14, alignItems: "center", marginBottom: 20,
  },
  refreshText: { fontSize: 15, color: INK, fontWeight: "500" },

  footnote: { fontSize: 12, color: MUTED, lineHeight: 20, textAlign: "center", paddingHorizontal: 8 },
});
