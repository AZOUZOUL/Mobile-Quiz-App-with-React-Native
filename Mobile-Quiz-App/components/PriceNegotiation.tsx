import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import { useAuth } from "../lib/AuthProvider";
import type { MissionDetail } from "../lib/missions";
import { formatPrice } from "../lib/format";
import { isMyAgentVerified } from "../lib/agent";
import {
  proposeAgentOffer,
  acceptAgentOffer,
  rejectAgentOffer,
  withdrawAgentOffer,
  computeCommission,
} from "../lib/pricing";

// "15 000" ou "2,5" devient un nombre, sinon null
function parseAmount(s: string): number | null {
  if (!s.trim()) return null;
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return isNaN(n) ? null : n;
}

function Card({ children }: PropsWithChildren) {
  return (
    <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6 mb-6">
      {children}
    </View>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row justify-between py-2 border-b border-orange-300/40">
      <Text className="text-orange-200">{label}</Text>
      <Text className={strong ? "text-white font-bold" : "text-white"}>{value}</Text>
    </View>
  );
}

type Props = { mission: MissionDetail; onChange: () => void };

export default function PriceNegotiation({ mission, onChange }: Props) {
  const { session } = useAuth();
  const myId = session?.user.id;

  const isClient = !!myId && mission.client_id === myId;
  const isAssignedAgent = !!myId && mission.agent_id === myId;
  const isOpen = mission.status === "requested" && mission.agent_id === null;
  const locked = mission.price_locked_at !== null;
  const myPending = !!myId && mission.pending_agent_id === myId;
  const currency = mission.currency;
  const budget = mission.client_service_budget;

  const [verified, setVerified] = useState<boolean>(false);
  const [service, setService] = useState<string>("");
  const [shipping, setShipping] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || isClient || !myId) return;
    isMyAgentVerified()
      .then(setVerified)
      .catch(() => setVerified(false));
  }, [isOpen, isClient, myId]);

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

  // ----- Agent : proposition -----
  const serviceNum = parseAmount(service);
  const shippingNum = mission.delivery_requested ? parseAmount(shipping) ?? 0 : 0;
  const preview = serviceNum !== null && serviceNum > 0 ? computeCommission(serviceNum) : null;
  const overBudget = budget !== null && serviceNum !== null && serviceNum > budget;

  const sendProposal = () =>
    run(() => proposeAgentOffer(mission.id, serviceNum as number, shippingNum));

  const handlePropose = () => {
    if (serviceNum === null || serviceNum <= 0) {
      return Alert.alert("Erreur", "Indique un prix de service valide");
    }
    if (mission.delivery_requested && shipping.trim() && parseAmount(shipping) === null) {
      return Alert.alert("Erreur", "Le prix d'expédition doit être un nombre");
    }
    if (overBudget) {
      return Alert.alert(
        "Au-dessus du budget du client",
        `Le client a indiqué un budget de ${formatPrice(budget, currency)}. Il peut refuser ta proposition. Envoyer quand même ?`,
        [
          { text: "Modifier", style: "cancel" },
          { text: "Envoyer", onPress: sendProposal },
        ]
      );
    }
    sendProposal();
  };

  // ----- Client : proposition reçue -----
  const pendingTotal =
    mission.agreed_price !== null && mission.pending_service !== null
      ? mission.agreed_price + mission.pending_service + (mission.pending_shipping ?? 0)
      : null;
  const pendingOverBudget =
    budget !== null && mission.pending_service !== null && mission.pending_service > budget;

  const handleAcceptOffer = () =>
    Alert.alert(
      "Accepter la proposition",
      "L'agent sera assigné à ta demande et le prix sera verrouillé.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Accepter", onPress: () => run(() => acceptAgentOffer(mission.id)) },
      ]
    );

  const handleRejectOffer = () =>
    Alert.alert("Refuser la proposition", "La demande restera disponible pour les agents.", [
      { text: "Non", style: "cancel" },
      { text: "Refuser", style: "destructive", onPress: () => run(() => rejectAgentOffer(mission.id)) },
    ]);

  // Client, demande libre
  if (isClient && isOpen) {
    return (
      <Card>
        <Text className="text-white font-semibold mb-4">Prix</Text>
        <Row label="Ton prix pour le produit" value={formatPrice(mission.agreed_price, currency)} />
        <Row label="Ton budget pour la prestation" value={formatPrice(budget, currency)} />

        {mission.pending_agent_id ? (
          <>
            <Text className="text-white font-semibold mt-5 mb-2">Proposition d'un agent</Text>
            <Row label="Prestation proposée" value={formatPrice(mission.pending_service, currency)} />
            {mission.delivery_requested && (
              <Row label="Expédition" value={formatPrice(mission.pending_shipping, currency)} />
            )}
            <Row label="Total à payer" value={formatPrice(pendingTotal, currency)} strong />

            {pendingOverBudget && (
              <Text className="text-orange-100 mt-3">
                Cette prestation dépasse ton budget. Tu peux discuter du prix via le chat
                après l'acceptation, ou refuser.
              </Text>
            )}

            <Pressable onPress={handleAcceptOffer} disabled={busy} className="bg-white rounded-xl p-4 mt-4">
              <Text className="text-center font-bold text-orange-800">Accepter cette proposition</Text>
            </Pressable>
            <Pressable
              onPress={handleRejectOffer}
              disabled={busy}
              className="rounded-xl p-4 mt-3 border border-white/60"
            >
              <Text className="text-center font-semibold text-white">Refuser</Text>
            </Pressable>
          </>
        ) : (
          <Text className="text-orange-200 mt-4">
            Un agent de ta zone peut accepter ta demande à ce prix, ou proposer un prix pour sa
            prestation, en tenant compte de ton budget. Tu pourras alors accepter ou refuser.
          </Text>
        )}
      </Card>
    );
  }

  // Agent vérifié, demande libre
  if (!isClient && isOpen && verified) {
    return (
      <Card>
        <Text className="text-white font-semibold mb-4">Prix</Text>
        <Row label="Prix du produit : " value={formatPrice(mission.agreed_price, currency)} />
        <Row label="Budget pour la prestation: " value={formatPrice(budget, currency)} />

        {myPending ? (
          <>
            <Text className="text-white mt-4 mb-2">
              Ta proposition est en attente de la décision du client.
            </Text>
            <Row label="Ta prestation" value={formatPrice(mission.pending_service, currency)} />
            {mission.delivery_requested && (
              <Row label="Expédition" value={formatPrice(mission.pending_shipping, currency)} />
            )}
            <Pressable
              onPress={() => run(() => withdrawAgentOffer(mission.id))}
              disabled={busy}
              className="rounded-xl p-4 mt-4 border border-white/60"
            >
              <Text className="text-center font-semibold text-white">Retirer ma proposition</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text className="text-white font-semibold mt-5 mb-2">Ton prix de service</Text>
            <TextInput
              className="bg-white rounded-xl px-4 py-3 text-base text-gray-800 mb-3"
              placeholder="Ex : 2000"
              placeholderTextColor="#9ca3af"
              value={service}
              onChangeText={setService}
              keyboardType="numeric"
            />

            {mission.delivery_requested && (
              <>
                <Text className="text-white font-semibold mb-2">Prix d'expédition</Text>
                <TextInput
                  className="bg-white rounded-xl px-4 py-3 text-base text-gray-800 mb-3"
                  placeholder="Ex : 1000"
                  placeholderTextColor="#9ca3af"
                  value={shipping}
                  onChangeText={setShipping}
                  keyboardType="numeric"
                />
              </>
            )}

            {overBudget && (
              <Text className="text-orange-100 mb-3">
                Ton prix dépasse le budget du client. Tu peux l'envoyer quand même, mais il risque de refuser.
              </Text>
            )}

            {preview !== null && serviceNum !== null && (
              <View className="bg-white/20 rounded-xl p-3 mb-3">
                <Text className="text-white">Commission plateforme : {formatPrice(preview, currency)}</Text>
                <Text className="text-white font-bold">
                  Ton gain net : {formatPrice(serviceNum - preview, currency)}
                </Text>
              </View>
            )}

            <Pressable
              onPress={handlePropose}
              disabled={busy}
              className={`rounded-xl p-4 ${busy ? "bg-orange-300" : "bg-orange-800"}`}
            >
              <Text className="text-white text-center font-bold">Proposer ce prix</Text>
            </Pressable>
            <Text className="text-orange-200 text-sm mt-3">
              Le client doit accepter ta proposition. Tu seras assigné à la demande une fois acceptée.
            </Text>
          </>
        )}
      </Card>
    );
  }

  // Mission acceptée : récapitulatif
  if ((isClient || isAssignedAgent) && locked) {
    return (
      <Card>
        <Text className="text-white font-semibold mb-4">Prix verrouillé</Text>
        <Row label="Produit" value={formatPrice(mission.agreed_price, currency)} />
        <Row label="Prestation" value={formatPrice(mission.service_price, currency)} />
        {mission.delivery_requested && (
          <Row label="Expédition" value={formatPrice(mission.shipping_price, currency)} />
        )}
        <Row label="Total à payer" value={formatPrice(mission.total_due, currency)} strong />
        {isAssignedAgent && (
          <>
            <Row label="Commission plateforme" value={formatPrice(mission.platform_commission, currency)} />
            <Row label="Ton gain net" value={formatPrice(mission.agent_net, currency)} strong />
          </>
        )}
      </Card>
    );
  }

  return null;
}