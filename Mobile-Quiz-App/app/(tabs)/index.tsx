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
  fetchMyBlockingMission,
} from "../../lib/agent";
import type { BlockingMission } from "../../lib/agent";
import { formatPrice } from "../../lib/format";

// Attend au plus 10 secondes : une requête bloquée ne fait plus tourner l'écran sans fin
function withTimeout<T>(promise: Promise<T>, ms = 10000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Le serveur met trop de temps à répondre")), ms)
    ),
  ]);
}

// Carte de mission : le texte ouvre le détail, les boutons sont en dessous
function MissionCard({
  mission,
  actionLabel,
  onAction,
  showView = false,
}: {
  mission: Mission;
  actionLabel?: string;
  onAction?: () => void;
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
          <Text className="text-orange-700 font-semibold">{STATUS_LABELS[mission.status]}</Text>
          <Text className="text-gray-600">{formatPrice(mission.agreed_price, mission.currency)}</Text>
        </View>
      </Pressable>

      {hasActions && (
        <View className="flex-row items-center gap-3 mt-5">
          {showView && (
            <Pressable onPress={open} className="rounded-xl px-5 py-3 border border-orange-400 bg-orange-50">
              <Text className="text-orange-800 font-semibold text-sm">Voir</Text>
            </Pressable>
          )}

          {actionLabel && onAction && (
            <Pressable onPress={onAction} className="flex-1 rounded-xl py-3 bg-orange-800">
              <Text className="text-white text-center font-bold">{actionLabel}</Text>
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
  const [blocking, setBlocking] = useState<BlockingMission | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const p = await withTimeout(fetchMyProfile());
    setProfile(p);
    if (!p) return;

    if (p.role === "client") {
      const list = await withTimeout(fetchMyMissions());
      setMissions(list);
      return;
    }

    if (p.role === "agent") {
      // Chaque lecture est indépendante : une seule erreur n'efface pas le reste
      const [verifiedRes, openRes, assignedRes, blockingRes] = await Promise.allSettled([
        withTimeout(isMyAgentVerified()),
        withTimeout(fetchOpenMissions()),
        withTimeout(fetchAssignedMissions()),
        withTimeout(fetchMyBlockingMission()),
      ]);

      setVerified(verifiedRes.status === "fulfilled" ? verifiedRes.value : false);
      setOpenMissions(openRes.status === "fulfilled" ? openRes.value : []);
      setAssignedMissions(assignedRes.status === "fulfilled" ? assignedRes.value : []);
      setBlocking(blockingRes.status === "fulfilled" ? blockingRes.value : null);

      [verifiedRes, openRes, assignedRes, blockingRes].forEach((r) => {
        if (r.status === "rejected") console.warn("Chargement agent :", r.reason?.message);
      });
    }
  };

  // Recharge à chaque affichage de l'onglet, et se termine toujours
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(null);

      load()
        .catch((e: any) => {
          console.warn("Tableau de bord :", e?.message);
          if (active) setError(e?.message ?? "Erreur inconnue");
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [])
  );

  // Toucher « Accepter » : bloqué si l'agent a une mission à finaliser
  const handleAccept = (missionId: string) => {
    if (blocking) {
      return Alert.alert(
        "Mission à finaliser",
        "Tu dois d'abord finaliser ta mission en cours : transmettre ta commission à Eshu, puis attendre la confirmation d'un administrateur. Tu peux consulter les demandes, mais pas en accepter."
      );
    }
    router.push(`/mission/${missionId}` as any);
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
        <Text className="text-red-600 text-center mb-4">Erreur : {error}</Text>
        <Pressable
          onPress={() => {
            setLoading(true);
            setError(null);
            load()
              .catch((e: any) => setError(e?.message ?? "Erreur inconnue"))
              .finally(() => setLoading(false));
          }}
          className="bg-orange-800 rounded-xl px-6 py-3"
        >
          <Text className="text-white font-bold">Réessayer</Text>
        </Pressable>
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
      <ScrollView
        className="flex-1 bg-orange-100"
        contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 40 }}
      >
        <Text className="text-2xl font-bold text-orange-800">Salut {profile.full_name} !</Text>
        <Text className="text-gray-600 mb-6">Tes missions de liaison</Text>

        {/* Bandeau : mission à finaliser */}
        {blocking && (
          <View className="bg-orange-800 rounded-3xl p-5 mb-6">
            <Text className="text-orange-200 text-xs font-bold uppercase tracking-widest mb-1">
              Action requise
            </Text>
            <Text className="text-white font-bold text-lg mb-1">Finalise ta mission en cours</Text>
            <Text className="text-orange-100 mb-3" numberOfLines={2}>
              {blocking.product_description}
            </Text>
            <Text className="text-orange-100 text-sm mb-4">
              Transmets ta commission à Eshu et attends la confirmation d'un administrateur. Tu pourras ensuite accepter de nouvelles demandes.
            </Text>
            <Pressable
              onPress={() => router.push(`/mission/${blocking.id}` as any)}
              className="bg-white rounded-xl p-3"
            >
              <Text className="text-center font-bold text-orange-800">Ouvrir ma mission en cours</Text>
            </Pressable>
          </View>
        )}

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
                  actionLabel={blocking ? "Accepter (bloqué)" : "Accepter"}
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

      <Pressable onPress={() => router.push("/new-request" as any)} className="rounded-2xl bg-orange-800 p-4 mb-6">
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