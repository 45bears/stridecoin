import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Text } from "react-native";

const INK   = "#1A1814";
const MUTED = "#8A847A";
const CREAM = "#F5F0E8";

export default function Layout() {
  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: CREAM,
            borderTopColor: "#D9D4CC",
            borderTopWidth: 0.5,
            height: 84,
            paddingBottom: 24,
            paddingTop: 10,
          },
          tabBarActiveTintColor: INK,
          tabBarInactiveTintColor: MUTED,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "500" },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Wallet",
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🦶</Text>,
          }}
        />
        <Tabs.Screen
          name="gift"
          options={{
            title: "Gift",
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>🎁</Text>,
          }}
        />
        <Tabs.Screen
          name="audit"
          options={{
            title: "Audit",
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📊</Text>,
          }}
        />
      </Tabs>
    </>
  );
}
