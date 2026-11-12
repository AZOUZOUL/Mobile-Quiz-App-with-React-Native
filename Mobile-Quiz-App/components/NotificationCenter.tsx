import { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Animated,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { useRouter, usePathname, useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../lib/AuthProvider";
import {
  fetchUnreadNotifications,
  markNotificationRead,
  markMissionNotificationsRead,
  markNotificationsSeen,
  subscribeToNewNotifications,
} from "../lib/notifications";
import type { AppNotification } from "../lib/notifications";


const BUBBLE = 52;
const MARGIN = 16;
const DRAG_TOLERANCE = 6;

// Premier segment des écrans de l'application (pas la connexion ni l'inscription)
const APP_SEGMENTS = ["(tabs)", "mission", "new-request"];

export default function NotificationCenter() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const userId = session?.user.id;

  // Identifiant réel de la demande ouverte, par exemple "3f2a..." sur /mission/3f2a...
  const openMissionId = pathname.match(/^\/mission\/([^/]+)/)?.[1] ?? null;

  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState<boolean>(false);

  const pan = useRef(new Animated.ValueXY({ x: MARGIN, y: insets.top + 8 })).current;
  const current = useRef({ x: MARGIN, y: insets.top + 8 });
  const start = useRef({ x: 0, y: 0 });
  const moved = useRef<boolean>(false);

  useEffect(() => {
    const id = pan.addListener((v) => {
      current.current = { x: v.x, y: v.y };
    });
    return () => pan.removeListener(id);
  }, [pan]);

  // Chargement et écoute, seulement pour un utilisateur connecté
  useEffect(() => {
    setItems([]);
    if (!userId) return;

    let active = true;

    fetchUnreadNotifications()
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((e) => console.warn("Notifications :", e.message));

    const unsubscribe = subscribeToNewNotifications(userId, (n) => {
      if (!active) return;
      setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);

  // Ouvrir une demande (de n'importe quelle manière) : ses notifications sont lues
  useEffect(() => {
    if (!openMissionId) return;
    markMissionNotificationsRead(openMissionId).catch((e) =>
      console.warn("Lecture :", e.message)
    );
  }, [openMissionId]);

  // Retire de la liste les notifications de la demande ouverte.
  // Se relance aussi quand la liste se remplit, si le chargement finit après l'ouverture.
  useEffect(() => {
    if (!openMissionId) return;
    setItems((prev) =>
      prev.some((n) => n.mission_id === openMissionId)
        ? prev.filter((n) => n.mission_id !== openMissionId)
        : prev
    );
  }, [openMissionId, items]);

  // Ouvrir la liste : le compteur passe à zéro, mais les messages restent affichés
  const openList = () => {
    setOpen(true);
    if (items.some((n) => !n.seen)) {
      setItems((prev) => prev.map((n) => ({ ...n, seen: true })));
      markNotificationsSeen().catch((e) => console.warn("Vu :", e.message));
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > DRAG_TOLERANCE || Math.abs(g.dy) > DRAG_TOLERANCE,
      onPanResponderGrant: () => {
        moved.current = false;
        start.current = { ...current.current };
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > DRAG_TOLERANCE || Math.abs(g.dy) > DRAG_TOLERANCE) {
          moved.current = true;
        }
        pan.setValue({ x: start.current.x + g.dx, y: start.current.y + g.dy });
      },
      onPanResponderRelease: () => {
        if (!moved.current) {
          openList();
          return;
        }
        const minY = insets.top + MARGIN;
        const maxY = height - insets.bottom - BUBBLE - 120;
        const y = Math.min(Math.max(current.current.y, minY), maxY);
        const centerX = current.current.x + BUBBLE / 2;
        const x = centerX < width / 2 ? MARGIN : width - BUBBLE - MARGIN;

        Animated.spring(pan, {
          toValue: { x, y },
          useNativeDriver: false,
          friction: 7,
        }).start();
      },
    })
  ).current;

  // Toucher un message : ouvre la demande et retire tous ses messages
  const openNotification = (n: AppNotification) => {
    setOpen(false);
    setItems((prev) => prev.filter((x) => x.mission_id !== n.mission_id));
    markMissionNotificationsRead(n.mission_id).catch((e) =>
      console.warn("Lecture :", e.message)
    );
    router.push(`/mission/${n.mission_id}` as any);
  };

  const markAllRead = async () => {
    const ids = items.map((i) => i.id);
    setItems([]);
    await Promise.all(ids.map((id) => markNotificationRead(id)));
  };

  // N'afficher la bulle que dans l'application, connecté, une fois la session chargée
  const inApp = APP_SEGMENTS.includes(String(segments[0]));
  if (loading || !session || !userId || !inApp) return null;

  const unseen = items.filter((n) => !n.seen).length;

  return (
    <>
      {items.length > 0 && (
        <Animated.View
          {...panResponder.panHandlers}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            zIndex: 90,
            width: BUBBLE,
            height: BUBBLE,
            transform: pan.getTranslateTransform(),
            shadowColor: "#7c2d12",
            shadowOpacity: 0.25,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
          className="bg-white rounded-2xl items-center justify-center border border-orange-100"
        >
          <Ionicons name="notifications-outline" size={24} color="#9a3412" />
          {unseen > 0 && (
            <View className="absolute -top-1.5 -right-1.5 bg-red-500 rounded-full min-w-[20px] h-5 px-1 items-center justify-center">
              <Text className="text-white text-xs font-bold">
                {unseen > 9 ? "9+" : unseen}
              </Text>
            </View>
          )}
        </Animated.View>
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 bg-black/40 justify-end">
          <Pressable className="flex-1" onPress={() => setOpen(false)} />

          <View className="bg-white rounded-t-3xl p-5 pb-10" style={{ maxHeight: "70%" }}>
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-xl font-bold text-orange-800">Notifications</Text>
              <Pressable onPress={() => setOpen(false)}>
                <Ionicons name="close" size={24} color="#9a3412" />
              </Pressable>
            </View>

            {items.length === 0 ? (
              <Text className="text-gray-500 text-center py-6">Aucune notification non lue.</Text>
            ) : (
              <ScrollView>
                {items.map((n) => (
                  <Pressable
                    key={n.id}
                    onPress={() => openNotification(n)}
                    className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-3"
                  >
                    <Text className="font-bold text-orange-800 mb-1">{n.title}</Text>
                    <Text className="text-gray-700">{n.body}</Text>
                    <Text className="text-orange-600 text-xs mt-2">Touche pour voir la demande</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {items.length > 0 && (
              <Pressable onPress={markAllRead} className="bg-orange-800 rounded-xl p-3 mt-2">
                <Text className="text-white text-center font-bold">Tout marquer comme lu</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}