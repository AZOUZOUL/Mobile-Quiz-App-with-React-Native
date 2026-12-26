import { useEffect, useState } from "react";
import { View, Text, Pressable, Alert, ActivityIndicator, Image, Modal, useWindowDimensions } from "react-native";
import { useAuth } from "../lib/AuthProvider";
import type { MissionDetail } from "../lib/missions";
import { formatPrice } from "../lib/format";
import { fetchAgentPaymentPhone, sendPaymentProof } from "../lib/payment";
import { confirmPaymentReceived } from "../lib/agent";
import { getPhotoUrl } from "../lib/storage";

type Props = { mission: MissionDetail; onChange: () => void };

// Affiche la capture du paiement, en vignette cliquable
function PaymentProof({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    getPhotoUrl(path)
      .then(setUrl)
      .catch((e) => console.warn("Capture impossible :", e.message));
  }, [path]);

  if (!url) {
    return <ActivityIndicator color="#fed7aa" />;
  }

  return (
    <>
      <Pressable
        onPress={() => setFullscreen(true)}
        className="rounded-2xl overflow-hidden border border-orange-300 mb-3"
      >
        <Image
          source={{ uri: url }}
          style={{ width: "100%", height: 200 }}
          resizeMode="cover"
          onError={(e) => console.warn("Erreur capture :", e.nativeEvent.error)}
        />
        <Text className="text-center text-orange-200 text-xs py-2 bg-orange-700/40">
          Touche la capture pour l'agrandir
        </Text>
      </Pressable>

      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View className="flex-1 bg-black/95 justify-center">
          <Pressable
            onPress={() => setFullscreen(false)}
            className="absolute top-14 right-5 z-10 bg-white/20 rounded-full px-4 py-2"
          >
            <Text className="text-white font-bold">Fermer</Text>
          </Pressable>
          <Image source={{ uri: url }} style={{ width, height: height * 0.8 }} resizeMode="contain" />
        </View>
      </Modal>
    </>
  );
}

export default function PaymentStep({ mission, onChange }: Props) {
  const { session } = useAuth();
  const myId = session?.user.id;
  const isClient = mission.client_id === myId;
  const isAgent = mission.agent_id === myId;

  const [phone, setPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  // Le client lit le numéro de l'agent une fois le prix verrouillé
  useEffect(() => {
    if (!isClient || mission.price_locked_at === null) return;
    if (!["accepted", "merchant_contacted", "goods_collected", "payment_pending"].includes(mission.status)) return;
    setLoadingPhone(true);
    fetchAgentPaymentPhone(mission.id)
      .then(setPhone)
      .catch((e) => console.warn("Numéro :", e.message))
      .finally(() => setLoadingPhone(false));
  }, [mission.id, mission.status, isClient, mission.price_locked_at]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      onChange();
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Action impossible");
    } finally {
      setBusy(false);
    }
  };

  if (!isClient && !isAgent) return null;

  const showPhoneBlock =
    isClient &&
    mission.price_locked_at !== null &&
    ["goods_collected", "payment_pending"].includes(mission.status);
  const showProofButton =
    isClient && mission.status === "payment_pending" && !mission.payment_confirmed_at;
  const showConfirmButton =
    isAgent && mission.status === "payment_pending" && mission.payment_proof_url !== null;

  // Rien à afficher si la section paiement n'est pas concernée
  if (mission.status !== "payment_pending" && !showPhoneBlock && !mission.payment_proof_url) return null;

  return (
    <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
      <Text className="text-white font-semibold mb-4">Paiement</Text>

      {showPhoneBlock && (
        <View className="bg-white rounded-2xl p-4 mb-4">
          <Text className="text-orange-800 font-bold mb-1">Payer l'agent</Text>
          {loadingPhone ? (
            <ActivityIndicator />
          ) : (
            <>
              <Text className="text-gray-800 text-lg font-bold">{phone ?? "Numéro indisponible"}</Text>
              <Text className="text-gray-600">
                Montant : {formatPrice(mission.total_due, mission.currency)}
              </Text>
            </>
          )}
        </View>
      )}

      {/* Capture visible pour le client et pour l'agent */}
      {mission.payment_proof_url && (
        <>
          <Text className="text-white font-semibold mb-2">Capture du paiement</Text>
          <PaymentProof path={mission.payment_proof_url} />
        </>
      )}

      {showProofButton && (
        <Pressable
          disabled={busy}
          onPress={() => run(() => sendPaymentProof(mission.id))}
          className={`rounded-xl p-4 mb-3 ${busy ? "bg-orange-300" : "bg-white"}`}
        >
          <Text className="text-center font-bold text-orange-800">
            {mission.payment_proof_url ? "Remplacer la capture du paiement" : "Envoyer la capture du paiement *"}
          </Text>
        </Pressable>
      )}

      {isClient && mission.payment_proof_url && mission.status === "payment_pending" && (
        <Text className="text-orange-100 mb-3">Capture envoyée. En attente de la confirmation de l'agent.</Text>
      )}

      {showConfirmButton && (
        <Pressable
          disabled={busy}
          onPress={() =>
            Alert.alert("Confirmer le paiement", "Confirmes-tu avoir reçu le paiement du client ?", [
              { text: "Non", style: "cancel" },
              { text: "Oui, confirmer", onPress: () => run(() => confirmPaymentReceived(mission.id)) },
            ])
          }
          className="bg-orange-800 rounded-xl p-4"
        >
          <Text className="text-white text-center font-bold">J'ai reçu le paiement</Text>
        </Pressable>
      )}
    </View>
  );
}