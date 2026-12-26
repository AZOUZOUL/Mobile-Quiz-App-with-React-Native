import { useEffect, useState } from "react";
import { Text, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthProvider";
import { subscribeToNewNotifications, markNotificationRead } from "../lib/notifications";
import type { AppNotification } from "../lib/notifications";

// Carte blanche qui apparaît en haut de l'écran à chaque nouvelle notification
export default function NotificationBanner() {
  const { session } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<AppNotification | null>(null);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    return subscribeToNewNotifications(userId, (n) => setCurrent(n));
  }, [userId]);

  // Disparaît tout seul après 6 secondes
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setCurrent(null), 6000);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;

  const open = () => {
    const n = current;
    setCurrent(null);
    markNotificationRead(n.id);
    router.push(`/mission/${n.mission_id}` as any);
  };

  return (
    <Pressable
      onPress={open}
      style={{
        position: "absolute",
        top: insets.top + 72,
        left: 16,
        right: 16,
        zIndex: 100,
        shadowColor: "#7c2d12",
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
      className="bg-white rounded-3xl p-4 flex-row items-center border border-orange-100"
    >
      {/* Pastille orange avec l'icône */}
      <View className="w-11 h-11 rounded-2xl bg-orange-100 items-center justify-center mr-3">
        <Ionicons name="notifications" size={22} color="#f97316" />
      </View>

      <View className="flex-1">
        <Text className="font-bold text-orange-800 mb-0.5">{current.title}</Text>
        <Text className="text-gray-600 text-sm" numberOfLines={2}>
          {current.body}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color="#fb923c" style={{ marginLeft: 8 }} />
    </Pressable>
  );
}