import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { fetchDepositNumbers } from "../lib/deposit";
import type { DepositNumber } from "../lib/deposit";

// Numéros de dépôt Eshu, affichés sur le profil de l'agent
export default function DepositNumbers() {
  const [items, setItems] = useState<DepositNumber[] | null>(null);

  useEffect(() => {
    fetchDepositNumbers()
      .then(setItems)
      .catch((e) => {
        console.warn("Numéros de dépôt :", e.message);
        setItems([]);
      });
  }, []);

  return (
    <View className="bg-orange-700 rounded-3xl p-6 mb-6">
      <Text className="text-white font-semibold text-lg mb-1">Numéros de dépôt Eshu</Text>
      <Text className="text-orange-200 text-sm mb-4">
        Envoie ta commission à l'un de ces numéros, puis déclare ton envoi dans la mission.
      </Text>

      {items === null ? (
        <ActivityIndicator color="#fed7aa" />
      ) : items.length === 0 ? (
        <Text className="text-orange-200">Aucun numéro disponible pour le moment.</Text>
      ) : (
        items.map((d) => (
          <View key={d.phone} className="bg-white rounded-2xl p-4 mb-3">
            <Text className="text-orange-800 font-bold">{d.label}</Text>
            <Text className="text-gray-800 text-lg font-bold">{d.phone}</Text>
            <Text className="text-gray-600">{d.operator ?? "Opérateur non renseigné"}</Text>
          </View>
        ))
      )}
    </View>
  );
}