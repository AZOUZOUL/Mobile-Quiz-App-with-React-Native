import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../lib/AuthProvider";
import { fetchMyBlockingMission } from "../lib/agent";
import type { BlockingMission } from "../lib/agent";
import type { MissionDetail } from "../lib/missions";

type Props = { mission: MissionDetail };

export default function AgentGate({ mission, children }: PropsWithChildren<Props>) {
  const { session } = useAuth();
  const myId = session?.user.id;
  const isClient = mission.client_id === myId;
  const isOpen = mission.status === "requested" && mission.agent_id === null;

  const [blocking, setBlocking] = useState<BlockingMission | null>(null);

  useEffect(() => {
    if (!isOpen || isClient || !myId) return;
    fetchMyBlockingMission()
      .then(setBlocking)
      .catch(() => setBlocking(null));
  }, [isOpen, isClient, myId, mission.id]);

  // Agent bloqué sur une demande libre : il consulte, mais ne peut pas proposer
  if (blocking && isOpen && !isClient) {
    return (
      <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
        <Text className="text-white font-bold text-lg mb-2">Demande consultable, pas acceptable</Text>
        <Text className="text-orange-100 mb-4">
          Tu dois d'abord finaliser ta mission en cours : transmettre ta commission à Eshu, puis attendre la confirmation de réception par un administrateur.
        </Text>
        <View className="bg-white/20 rounded-xl p-3 mb-4">
          <Text className="text-orange-200 text-xs">Mission en cours</Text>
          <Text className="text-white font-semibold" numberOfLines={2}>
            {blocking.product_description}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push(`/mission/${blocking.id}` as any)}
          className="bg-white rounded-xl p-4"
        >
          <Text className="text-center font-bold text-orange-800">Ouvrir ma mission en cours</Text>
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}