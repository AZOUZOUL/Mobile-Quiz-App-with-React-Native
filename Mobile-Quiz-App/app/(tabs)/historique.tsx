import { useCallback, useState } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "../../lib/AuthProvider";
import { fetchHistory } from "../../lib/history";
import type { HistoryItem } from "../../lib/history";
import { STATUS_LABELS } from "../../lib/missions";
import { formatPrice } from "../../lib/format";

// Pastille de statut, colorée selon l'état de la mission
function StatusPill({ item }: { item: HistoryItem }) {
  const done = item.status === "completed";
  const stopped = item.status === "cancelled" || item.status === "disputed";
  const cls = done
    ? "bg-emerald-100 text-emerald-800"
    : stopped
      ? "bg-red-100 text-red-700"
      : "bg-orange-100 text-orange-800";
  const [bg, text] = cls.split(" text-");
  return (
    <View className={`${bg} rounded-full px-3 py-1`}>
      <Text className={`text-xs font-bold text-${text.split(" ")[0]}`}>
        {STATUS_LABELS[item.status]}
      </Text>
    </View>
  );
}

// Ligne de montant à l'intérieur d'une carte
function Amount({ label, value, strong = false, tone = "default" }: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "default" | "net" | "commission";
}) {
  const color =
    tone === "net" ? "text-emerald-700" : tone === "commission" ? "text-orange-700" : "text-gray-800";
  return (
    <View className="flex-row justify-between py-1.5">
      <Text className="text-gray-500">{label}</Text>
      <Text className={`${color} ${strong ? "font-bold" : "font-semibold"}`}>{value}</Text>
    </View>
  );
}

// Carte d'une transaction : vue client ou vue agent selon le rôle
function HistoryCard({ item, myId }: { item: HistoryItem; myId: string }) {
  const asClient = item.client_id === myId;
  const cur = item.currency;

  return (
    <Pressable
      onPress={() => router.push(`/mission/${item.id}` as any)}
      className="bg-white rounded-2xl p-4 mb-3 border border-orange-200"
    >
      <View className="flex-row justify-between items-start mb-2">
        <Text className="text-xs text-gray-500">
          {new Date(item.created_at).toLocaleDateString("fr-FR")}
        </Text>
        <StatusPill item={item} />
      </View>

      <Text className="font-bold text-gray-800 text-base mb-1" numberOfLines={2}>
        {item.product_description}
      </Text>
      <Text className="text-gray-500 text-sm mb-3">
        {asClient ? "Agent" : "Client"} : {item.other_name}
      </Text>

      <View className="border-t border-orange-100 pt-2">
        {asClient ? (
          <Amount label="Total payé" value={formatPrice(item.total_due, cur)} strong />
        ) : (
          <>
            <Amount label="Ta prestation" value={formatPrice(item.service_price, cur)} />
            <Amount label="Commission Eshu" value={formatPrice(item.platform_commission, cur)} tone="commission" />
            <Amount label="Ton gain net" value={formatPrice(item.agent_net, cur)} tone="net" strong />
          </>
        )}
      </View>
    </Pressable>
  );
}

// Tuile de synthèse
function Tile({ label, value, tone = "default" }: {
  label: string;
  value: string;
  tone?: "default" | "net" | "commission";
}) {
  const color =
    tone === "net" ? "text-emerald-700" : tone === "commission" ? "text-orange-700" : "text-orange-900";
  return (
    <View className="flex-1 bg-white rounded-2xl p-4 border border-orange-200">
      <Text className="text-xs uppercase tracking-wider text-gray-500 mb-1">{label}</Text>
      <Text className={`text-lg font-bold ${color}`}>{value}</Text>
    </View>
  );
}

export default function HistoriqueScreen() {
  const { session } = useAuth();
  const myId = session?.user.id ?? "";

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(null);

      fetchHistory(myId)
        .then((list) => {
          if (active) setItems(list);
        })
        .catch((e: any) => {
          console.warn("Historique :", e?.message);
          if (active) setError(e?.message ?? "Erreur inconnue");
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [myId])
  );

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

  // Synthèse côté client : ce qu'il a payé
  const asClient = items.filter((i) => i.client_id === myId);
  const clientPaid = asClient
    .filter((i) => i.payment_confirmed_at)
    .reduce((sum, i) => sum + (i.total_due ?? 0), 0);

  // Synthèse côté agent : ce qu'il a gagné, et ce qu'il nous doit
  const asAgent = items.filter((i) => i.client_id !== myId);
  const agentNet = asAgent
    .filter((i) => i.payment_confirmed_at)
    .reduce((sum, i) => sum + (i.agent_net ?? 0), 0);
  const agentCommission = asAgent
    .filter((i) => i.payment_confirmed_at)
    .reduce((sum, i) => sum + (i.platform_commission ?? 0), 0);

  const currency = items[0]?.currency ?? "XOF";

  return (
    <ScrollView
      className="flex-1 bg-orange-100"
      contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 40 }}
    >
      <Text className="text-2xl font-bold text-orange-800">Historique</Text>
      <Text className="text-gray-600 mb-6">Toutes tes transactions, en un coup d'œil</Text>

      {asClient.length > 0 && (
        <View className="flex-row gap-3 mb-3">
          <Tile label="Demandes" value={String(asClient.length)} />
          <Tile label="Total payé" value={formatPrice(clientPaid, currency)} />
        </View>
      )}

      {asAgent.length > 0 && (
        <View className="flex-row gap-3 mb-3">
          <Tile label="Missions" value={String(asAgent.length)} />
          <Tile label="Gains nets" value={formatPrice(agentNet, currency)} tone="net" />
          <Tile label="Commission Eshu" value={formatPrice(agentCommission, currency)} tone="commission" />
        </View>
      )}

      <Text className="text-lg font-bold text-orange-800 mt-4 mb-3">Transactions</Text>

      {items.length === 0 ? (
        <Text className="text-gray-500 mt-4">Aucune transaction pour le moment.</Text>
      ) : (
        items.map((item) => <HistoryCard key={item.id} item={item} myId={myId} />)
      )}
    </ScrollView>
  );
}