import { useEffect, useState } from "react";
import { View, Text, Pressable, Alert } from "react-native";
import { useAuth } from "../lib/AuthProvider";
import { STATUS_LABELS } from "../lib/missions";
import type { MissionDetail } from "../lib/missions";
import {
  NEXT_STATUS,
  acceptMission,
  releaseMission,
  advanceMission,
  attachMissionPhoto,
  isMyAgentVerified,
} from "../lib/agent";
import { pickImage, uploadMissionPhoto } from "../lib/storage";

type Props = {
  mission: MissionDetail;
  onChange: () => void; // recharge le détail après une action
};

export default function AgentMissionActions({ mission, onChange }: Props) {
  const { session } = useAuth();
  const [busy, setBusy] = useState<boolean>(false);
  const [verified, setVerified] = useState<boolean>(false);

  const isMine = mission.agent_id !== null && mission.agent_id === session?.user.id;
  const isOpen = mission.agent_id === null && mission.status === "requested";

  // Seulement pour une demande libre : vérifie que cet utilisateur est un agent validé
  useEffect(() => {
    if (!isOpen) return;
    isMyAgentVerified()
      .then(setVerified)
      .catch(() => setVerified(false));
  }, [isOpen]);

  // Rien à afficher pour un client, ou pour un agent sans droit sur cette demande
  if (!isMine && !(isOpen && verified)) return null;

  const next = NEXT_STATUS[mission.status];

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

  const handleAccept = () =>
    Alert.alert("Accepter", "Tu t'engages à prendre cette demande en charge.", [
      { text: "Annuler", style: "cancel" },
      { text: "Accepter", onPress: () => run(() => acceptMission(mission.id)) },
    ]);

  const handleRelease = () =>
    Alert.alert(
      "Annuler mon acceptation",
      "La demande sera remise à disposition des autres agents.",
      [
        { text: "Non", style: "cancel" },
        {
          text: "Oui, annuler",
          style: "destructive",
          onPress: () => run(() => releaseMission(mission.id)),
        },
      ]
    );

  const handleNext = () => {
    if (!next) return;
    Alert.alert("Confirmer", `Passer à « ${STATUS_LABELS[next]} » ?`, [
      { text: "Annuler", style: "cancel" },
      { text: "Confirmer", onPress: () => run(() => advanceMission(mission.id, next)) },
    ]);
  };

  const handlePhoto = (kind: "receipt" | "delivery") =>
    run(async () => {
      const asset = await pickImage();
      if (!asset) return;
      const path = await uploadMissionPhoto(mission.id, kind, asset);
      await attachMissionPhoto(mission.id, kind, path);
    });

  return (
    <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
      <Text className="text-white font-semibold mb-4">
        {isMine ? "Actions de l'agent" : "Nouvelle demande"}
      </Text>

      {/* Demande libre : accepter */}
      {isOpen && verified && (
        <Pressable
          disabled={busy}
          onPress={handleAccept}
          className={`rounded-xl p-4 ${busy ? "bg-orange-300" : "bg-orange-800"}`}
        >
          <Text className="text-white text-center font-bold">
            {busy ? "En cours..." : "Accepter cette demande"}
          </Text>
        </Pressable>
      )}

      {/* Mission de l'agent : avancer, photos, annuler */}
      {isMine && (
        <>
          {next ? (
            <Pressable
              disabled={busy}
              onPress={handleNext}
              className={`rounded-xl p-4 mb-3 ${busy ? "bg-orange-300" : "bg-orange-800"}`}
            >
              <Text className="text-white text-center font-bold">
                {busy ? "En cours..." : `Passer à : ${STATUS_LABELS[next]}`}
              </Text>
            </Pressable>
          ) : (
            <Text className="text-orange-200 mb-3">Mission terminée.</Text>
          )}

          <Pressable
            disabled={busy}
            onPress={() => handlePhoto("receipt")}
            className="bg-white rounded-xl p-4 mb-3"
          >
            <Text className="text-center font-semibold text-orange-800">
              {mission.receipt_photo_url ? "Remplacer la photo du reçu" : "Ajouter la photo du reçu"}
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={() => handlePhoto("delivery")}
            className="bg-white rounded-xl p-4"
          >
            <Text className="text-center font-semibold text-orange-800">
              {mission.delivery_photo_url ? "Remplacer la photo du colis" : "Ajouter la photo du colis"}
            </Text>
          </Pressable>

          {/* L'annulation n'est possible qu'à l'étape « Agent trouvé » */}
          {mission.status === "accepted" && (
            <Pressable
              disabled={busy}
              onPress={handleRelease}
              className="rounded-xl p-4 mt-3 border border-red-300"
            >
              <Text className="text-center font-semibold text-red-200">
                Annuler mon acceptation
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}