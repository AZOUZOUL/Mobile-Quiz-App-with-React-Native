import { useCallback, useState } from "react";
import { View, Text, ActivityIndicator, Pressable, FlatList, ScrollView, Alert } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { fetchMyProfile } from "../../lib/profile";
import type { Profile } from "../../lib/profile";
import { fetchMyMissions, STATUS_LABELS } from "../../lib/missions";
import type { Mission } from "../../lib/missions";
import {
  isMyAgentVerified,
  fetchOpenMissions,
  fetchAssignedMissions,
  acceptMission,
} from "../../lib/agent";
import { formatPrice } from "../../lib/format";


// Carte de mission : le texte ouvre le détail, les boutons sont en dessous
function MissionCard({
  mission,
  actionLabel,
  onAction,
  actionDisabled,
  showView = false,
}: {
  mission: Mission;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
  showView?: boolean;
}) {
  const open = () => router.push(`/mission/${mission.id}` as any);
  const hasActions = (actionLabel && onAction) || showView;

  return (
    <View className="bg-white rounded-2xl p-4 mb-3 border border-orange-200">
      <Pressable onPress={open}>
        <Text className="font-bold text-gray-800 mb-2" numberOfLines={2}>
          {mission.product_description}
        </Text>
        <View className="flex-row justify-between items-center">
          <Text className="text-orange-700 font-semibold">
            {STATUS_LABELS[mission.status]}
          </Text>
          <Text className="text-gray-600">
            {formatPrice(mission.agreed_price, mission.currency)}
          </Text>
        </View>
      </Pressable>

      {hasActions && (
        <View className="flex-row items-center gap-3 mt-5">
          {showView && (
            <Pressable
              onPress={open}
              className="rounded-xl px-5 py-3 border border-orange-400 bg-orange-50"
            >
              <Text className="text-orange-800 font-semibold text-sm">Voir</Text>
            </Pressable>
          )}

          {actionLabel && onAction && (
            <Pressable
              onPress={onAction}
              disabled={actionDisabled}
              className={`flex-1 rounded-xl py-3 ${
                actionDisabled ? "bg-orange-300" : "bg-orange-800"
              }`}
            >
              <Text className="text-white text-center font-bold">
                {actionDisabled ? "En cours..." : actionLabel}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [openMissions, setOpenMissions] = useState<Mission[]>([]);
  const [assignedMissions, setAssignedMissions] = useState<Mission[]>([]);
  const [verified, setVerified] = useState<boolean>(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Charge les données selon le rôle
  const load = async () => {
    const p = await fetchMyProfile();
    setProfile(p);

    if (p?.role === "client") {
      setMissions(await fetchMyMissions());
    } else if (p?.role === "agent") {
      const [isVerified, open, assigned] = await Promise.all([
        isMyAgentVerified(),
        fetchOpenMissions(),
        fetchAssignedMissions(),
      ]);
      setVerified(isVerified);
      setOpenMissions(open);
      setAssignedMissions(assigned);
    }
  };

  // Recharge à chaque affichage de l'onglet
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      setError(null);
      load()
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, [])
  );

  const handleAccept = async (missionId: string) => {
    setAccepting(missionId);
    try {
      await acceptMission(missionId);
      // Ouvre directement la mission acceptée
      router.push(`/mission/${missionId}` as any);
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Impossible d'accepter cette demande");
      await load();
    } finally {
      setAccepting(null);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-orange-100">
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 justify-center items-center bg-orange-100 px-6">
        <Text className="text-red-600 text-center">Erreur : {error}</Text>
      </View>
    );
  }

  if (!profile) {
    return (
      <View className="flex-1 justify-center items-center bg-orange-100 px-6">
        <Text className="text-orange-800 text-center">Profil introuvable.</Text>
      </View>
    );
  }

  // Vue agent
  if (profile.role === "agent") {
    return (
      <ScrollView className="flex-1 bg-orange-100" contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 40 }}>
        <Text className="text-2xl font-bold text-orange-800">Salut {profile.full_name} !</Text>
        <Text className="text-gray-600 mb-6">Tes missions de liaison</Text>

        {!verified ? (
          <View className="bg-white rounded-2xl p-5 border border-orange-200">
            <Text className="font-bold text-orange-800 mb-1">Compte en cours de vérification</Text>
            <Text className="text-gray-600">
              Tu verras les demandes disponibles dès que ton compte sera validé.
            </Text>
          </View>
        ) : (
          <>
            <Text className="text-lg font-bold text-orange-800 mb-3">Demandes disponibles</Text>
            {openMissions.length === 0 ? (
              <Text className="text-gray-500 mb-6">Aucune demande disponible pour le moment.</Text>
            ) : (
              openMissions.map((m) => (
                <MissionCard
                  key={m.id}
                  mission={m}
                  actionLabel="Accepter"
                  actionDisabled={accepting === m.id}
                  onAction={() => handleAccept(m.id)}
                  showView
                />
              ))
            )}
          </>
        )}

        <Text className="text-lg font-bold text-orange-800 mt-6 mb-3">Mes missions</Text>
        {assignedMissions.length === 0 ? (
          <Text className="text-gray-500">Tu n'as encore accepté aucune mission.</Text>
        ) : (
          assignedMissions.map((m) => <MissionCard key={m.id} mission={m} />)
        )}
      </ScrollView>
    );
  }

  // Vue client
  return (
    <View className="flex-1 bg-orange-100 px-5 pt-16 pb-6">
      <Text className="text-2xl font-bold text-orange-800">Salut {profile.full_name} !</Text>
      <Text className="text-gray-600 mb-6">Tes demandes d'achat</Text>

      <Pressable
        onPress={() => router.push("/new-request" as any)}
        className="rounded-2xl bg-orange-800 p-4 mb-6"
      >
        <Text className="text-white text-center font-bold text-lg">+ Nouvelle demande</Text>
      </Pressable>

      <FlatList
        data={missions}
        keyExtractor={(m) => m.id}
        ListEmptyComponent={
          <Text className="text-center text-gray-500 mt-10">Aucune demande pour le moment.</Text>
        }
        renderItem={({ item }) => <MissionCard mission={item} />}
      />
    </View>
  );
}