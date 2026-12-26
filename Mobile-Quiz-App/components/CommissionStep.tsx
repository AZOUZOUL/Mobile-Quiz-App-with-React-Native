import { useEffect, useState } from "react";
import { View, Text, Pressable, Alert, ActivityIndicator } from "react-native";
import { useAuth } from "../lib/AuthProvider";
import type { MissionDetail } from "../lib/missions";
import { formatPrice } from "../lib/format";
import { fetchCommissionForMission, declareCommission } from "../lib/commission";
import type { CommissionPayment } from "../lib/commission";

type Props = { mission: MissionDetail; onChange: () => void };

export default function CommissionStep({ mission, onChange }: Props) {
  const { session } = useAuth();
  const isAgent = mission.agent_id !== null && mission.agent_id === session?.user.id;

  const [commission, setCommission] = useState<CommissionPayment | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  // Charge la déclaration existante, uniquement pour l'agent d'une mission terminée
  useEffect(() => {
    if (!isAgent || mission.status !== "completed") return;
    setLoading(true);
    fetchCommissionForMission(mission.id)
      .then(setCommission)
      .catch((e) => console.warn("Commission :", e.message))
      .finally(() => setLoading(false));
  }, [mission.id, mission.status, isAgent]);

  if (!isAgent || mission.status !== "completed") return null;

  const handleDeclare = () =>
    Alert.alert(
      "Déclarer ma commission",
      "Tu dois avoir envoyé la commission à Eshu. Continuer et choisir la capture de ton envoi ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Continuer",
          onPress: async () => {
            setBusy(true);
            try {
              await declareCommission(mission.id);
              onChange();
              const fresh = await fetchCommissionForMission(mission.id);
              setCommission(fresh);
            } catch (e: any) {
              Alert.alert("Erreur", e.message || "Déclaration impossible");
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );

  return (
    <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
      <Text className="text-white font-semibold mb-4">Commission à Eshu</Text>

      {loading ? (
        <ActivityIndicator color="#fed7aa" />
      ) : (
        <>
          <Text className="text-orange-200">Montant à verser</Text>
          <Text className="text-white font-bold text-xl mb-4">
            {formatPrice(mission.platform_commission, mission.currency)}
          </Text>

          {commission?.status === "declared" && (
            <View className="bg-white rounded-2xl p-4">
              <Text className="text-orange-800 font-bold">Déclaration envoyée</Text>
              <Text className="text-gray-700 mt-1">
                En attente de la confirmation de réception par Eshu. Tu pourras accepter de nouvelles demandes après cette confirmation.
              </Text>
            </View>
          )}

          {commission?.status === "confirmed" && (
            <View className="bg-white rounded-2xl p-4">
              <Text className="text-orange-800 font-bold">Commission reçue, merci</Text>
            </View>
          )}

          {(!commission || commission.status === "rejected") && (
            <Pressable
              disabled={busy}
              onPress={handleDeclare}
              className={`rounded-xl p-4 ${busy ? "bg-orange-300" : "bg-orange-800"}`}
            >
              <Text className="text-white text-center font-bold">
                {busy ? "Envoi en cours..." : "J'ai envoyé ma commission"}
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}