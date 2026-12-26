import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, Alert, ActivityIndicator } from "react-native";
import PaymentPhoneInput from "./PaymentPhoneInput";
import type { PaymentValue } from "./PaymentPhoneInput";
import { COUNTRIES, DEFAULT_DIAL, validatePaymentPhone } from "../lib/payment";
import { fetchMyDepositNumber, saveMyDepositNumber } from "../lib/deposit";

// Numéro de dépôt de l'administrateur connecté : visible par les agents
export default function AdminDepositSettings() {
  const [label, setLabel] = useState<string>("");
  const [payment, setPayment] = useState<PaymentValue>({
    dial: DEFAULT_DIAL,
    number: "",
    operator: null,
  });
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    fetchMyDepositNumber()
      .then((d) => {
        if (!d) return;
        const dial = COUNTRIES.find((c) => d.phone.startsWith(c.dial))?.dial ?? DEFAULT_DIAL;
        setLabel(d.label);
        setPayment({ dial, number: d.phone.slice(dial.length), operator: d.operator });
        setCurrent(d.phone);
      })
      .catch((e) => console.warn("Numéro de dépôt :", e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    const error = validatePaymentPhone(payment.dial, payment.number, payment.operator);
    if (error) return Alert.alert("Erreur", error);

    setBusy(true);
    try {
      await saveMyDepositNumber(
        label,
        payment.dial,
        payment.number,
        payment.operator as string
      );
      setCurrent(payment.dial + payment.number);
      Alert.alert("Enregistré", "Ton numéro de dépôt est maintenant visible par les agents.");
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="bg-stone-800 border border-stone-700 rounded-3xl p-5 mb-5">
      <Text className="text-white font-bold text-lg mb-1">Mon numéro de dépôt</Text>
      <Text className="text-stone-400 text-sm mb-4">
        Les agents envoient leur commission à ce numéro.
      </Text>

      {loading ? (
        <ActivityIndicator color="#fdba74" />
      ) : (
        <>
          {current && (
            <View className="bg-stone-900 border border-stone-700 rounded-2xl p-4 mb-4">
              <Text className="text-stone-500 text-xs uppercase tracking-wider">Numéro actuel</Text>
              <Text className="text-white font-bold text-lg">{current}</Text>
            </View>
          )}

          <Text className="text-white font-semibold mb-2">Nom affiché aux agents</Text>
          <TextInput
            className="bg-white rounded-xl px-4 py-3 text-base text-gray-800 mb-5"
            placeholder="Ex : Eshu - Ouagadougou"
            placeholderTextColor="#9ca3af"
            value={label}
            onChangeText={setLabel}
          />

          <PaymentPhoneInput value={payment} onChange={setPayment} />

          <Pressable
            onPress={handleSave}
            disabled={busy}
            className={`rounded-xl p-4 mt-6 ${busy ? "bg-orange-300" : "bg-orange-600"}`}
          >
            <Text className="text-white text-center font-bold">
              {busy ? "Enregistrement..." : "Enregistrer mon numéro"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}