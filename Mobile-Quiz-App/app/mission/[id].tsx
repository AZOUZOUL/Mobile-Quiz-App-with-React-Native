import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { fetchMissionById, STATUS_LABELS } from "../../lib/missions";
import type { MissionDetail, MissionStatus } from "../../lib/missions";
import { formatPrice } from "../../lib/format";
import MissionChat from "../../components/MissionChat";
import { getPhotoUrl } from "../../lib/storage";
import AgentMissionActions from "../../components/AgentMissionActions";
import { useAuth } from "../../lib/AuthProvider";


// Étapes du parcours normal, dans l'ordre
const STEPS: MissionStatus[] = [
  "requested",
  "accepted",
  "merchant_contacted",
  "goods_collected",
  "payment_pending",
  "paid",
  "shipped",
  "completed",
];

export default function MissionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [mission, setMission] = useState<MissionDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const load = () =>
    fetchMissionById(id)
      .then(setMission)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    if (!id) return;
    load();
  }, [id]);
    
  const { session } = useAuth();

  const Back = (
    <Pressable onPress={() => router.back()} className="mb-6">
      <Text className="text-orange-200 font-semibold">← Retour</Text>
    </Pressable>
  );

  if (loading) {
      return (
     // Page de chargement du detail après click du bouton
      <View className="flex-1 justify-center items-center bg-amber-900">
        <ActivityIndicator size="large" color="#fed7aa" />
      </View>
    );
  }

  if (error || !mission) {
    return (
      <ScrollView className="flex-1 bg-orange-200" contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
        {Back}
        <Text className="text-white text-center">
          {error ? `Erreur : ${error}` : "Mission introuvable."}
        </Text>
      </ScrollView>
    );
  }

  const currentIndex = STEPS.indexOf(mission.status);
  const isStopped = mission.status === "cancelled" || mission.status === "disputed";
  
  // Le chat n'est accessible qu'au client et à l'agent de la mission
  const isParticipant =
  mission.client_id === session?.user.id || mission.agent_id === session?.user.id;

  return (
    // Le clavier pousse le contenu vers le haut au lieu de le cacher
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        // Page background des details de demande
        ref={scrollRef}
        className="flex-1 bg-stone-800"
        contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        {Back}

        <Text className="text-3xl font-bold text-white mb-2">{mission.product_description}</Text>
        <Text className="text-orange-200 mb-6">
          {formatPrice(mission.agreed_price, mission.currency)}
        </Text>
        
        {/* Photo du produit */}
        <ProductPhoto path={mission.product_photo_url} />
        {/* Preuves envoyées par l'agent */}
        <ProductPhoto path={mission.receipt_photo_url} />
        <ProductPhoto path={mission.delivery_photo_url} />

        {/* Statut actuel */}
        <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
          <Text className="text-white font-semibold mb-1">Statut actuel</Text>
          <Text className={`text-xl font-bold ${isStopped ? "text-red-200" : "text-white"}`}>
            {STATUS_LABELS[mission.status]}
          </Text>
          <Text className="text-orange-200 mt-2">
            Agent : {mission.agent_id ? "assigné" : "en recherche"}
          </Text>
        </View>
        
        {/* Actions réservées à l'agent de cette mission */}
        <AgentMissionActions mission={mission} onChange={load} />

        {/* Étapes */}
        {!isStopped && (
          <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
            <Text className="text-white font-semibold mb-4">Étapes</Text>
            {STEPS.map((step, index) => {
              const done = index <= currentIndex;
              const isLast = index === STEPS.length - 1;
              return (
                <View key={step} className="flex-row">
                  <View className="items-center mr-4">
                    <View
                      className={`w-6 h-6 rounded-full items-center justify-center ${
                        done ? "bg-white" : "bg-orange-900/40 border border-orange-300"
                      }`}
                    >
                      {done && <Text className="text-orange-700 text-xs font-bold">✓</Text>}
                    </View>
                    {!isLast && (
                      <View className={`w-0.5 flex-1 min-h-[24px] ${done ? "bg-white" : "bg-orange-300"}`} />
                    )}
                  </View>
                  <Text
                    className={`flex-1 pb-6 ${done ? "text-white font-semibold" : "text-orange-200"}`}
                  >
                    {STATUS_LABELS[step]}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Informations */}
        <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
          <Text className="text-white font-semibold mb-4">Informations</Text>
          <Info label="Commerçant" value={mission.merchant_name} />
          <Info label="Lieu d'échange" value={mission.meeting_place} />
          <Info label="Lien du produit" value={mission.product_link} />
          <Info
            label="Demande créée le"
            value={new Date(mission.created_at).toLocaleDateString("fr-FR")}
          />
        </View>

        {/* Chat : quand on touche la saisie, l'écran remonte jusqu'au chat */}
        {isParticipant ? (
          <MissionChat
            missionId={mission.id}
            onFocusInput={() => scrollRef.current?.scrollToEnd({ animated: true })}
          />
        ) : (
          <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6">
            <Text className="text-orange-200 text-center">
              Le chat s'ouvrira quand un agent aura accepté cette demande.
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Ligne d'information : n'affiche rien si la valeur est vide
function Info({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View className="mb-4">
      <Text className="text-orange-200 text-sm">{label}</Text>
      <Text className="text-white font-semibold">{value}</Text>
    </View>
  );
}

// Affiche la photo du produit à partir de son chemin privé
function ProductPhoto({ path }: { path: string | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (!path) return;
    getPhotoUrl(path)
      .then(setUrl)
      .catch((e) => console.warn("Lien photo impossible :", e.message));
  }, [path]);

  if (!path || !url) return null;

  return (
    <>
      {/* Vignette : un toucher ouvre la photo en grand */}
      <Pressable
        onPress={() => setFullscreen(true)}
        className="mb-6 rounded-3xl overflow-hidden border border-orange-300"
      >
        <Image
          source={{ uri: url }}
          style={{ width: "100%", height: 220 }}
          resizeMode="cover"
          onError={(e) => console.warn("Erreur image :", e.nativeEvent.error)}
        />
        <Text className="text-center text-orange-200 text-xs py-2 bg-orange-700/40">
          Touche la photo pour l'agrandir
        </Text>
      </Pressable>

      {/* Affichage en plein écran */}
      <Modal
        visible={fullscreen}
        transparent
        animationType="fade"
        onRequestClose={() => setFullscreen(false)}
      >
        <View className="flex-1 bg-black/95">
          <Pressable
            onPress={() => setFullscreen(false)}
            className="absolute top-14 right-5 z-10 bg-white/20 rounded-full px-4 py-2"
          >
            <Text className="text-white font-bold">Fermer</Text>
          </Pressable>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
            maximumZoomScale={4}
            minimumZoomScale={1}
            centerContent
          >
            <Image
              source={{ uri: url }}
              style={{ width, height: height * 0.8 }}
              resizeMode="contain"
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}