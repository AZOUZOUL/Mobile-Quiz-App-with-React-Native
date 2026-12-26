import { useCallback, useState } from "react";
import { View, Text, Pressable, Alert, ScrollView, ActivityIndicator } from "react-native";
import { useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";
import { fetchMyProfile } from "../../lib/profile";
import {
  DEFAULT_DIAL,
  validatePaymentPhone,
  requestPaymentPhoneChange,
} from "../../lib/payment";
import PaymentPhoneInput from "../../components/PaymentPhoneInput";
import type { PaymentValue } from "../../components/PaymentPhoneInput";
import DepositNumbers from "../../components/DepositNumbers";

type PaymentDetails = {
  payment_phone: string | null;
  payment_operator: string | null;
  payment_country_code: string | null;
  pending_payment_phone: string | null;
  pending_payment_operator: string | null;
  pending_phone_at: string | null;
};

export default function ProfileScreen() {
  const [role, setRole] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [details, setDetails] = useState<PaymentDetails | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [editing, setEditing] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [form, setForm] = useState<PaymentValue>({
    dial: DEFAULT_DIAL,
    number: "",
    operator: null,
  });

  // Charge le profil et, pour un agent, ses informations de paiement
  const load = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setEmail(user.email ?? null);

    const p = await fetchMyProfile();
    setRole(p?.role ?? null);

    if (p?.role === "agent") {
      const { data, error } = await supabase
        .from("agent_details")
        .select(
          "payment_phone, payment_operator, payment_country_code, pending_payment_phone, pending_payment_operator, pending_phone_at"
        )
        .eq("profile_id", user.id)
        .maybeSingle();
      if (error) throw error;
      setDetails(data as PaymentDetails | null);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load()
        .catch((e) => Alert.alert("Erreur", e.message))
        .finally(() => setLoading(false));
    }, [])
  );

  const startEditing = () => {
    setForm({
      dial: details?.payment_country_code ?? DEFAULT_DIAL,
      number: "",
      operator: details?.payment_operator ?? null,
    });
    setEditing(true);
  };

  const handleSave = async () => {
    const error = validatePaymentPhone(form.dial, form.number, form.operator);
    if (error) return Alert.alert("Erreur", error);

    setBusy(true);
    try {
      await requestPaymentPhoneChange(form.dial, form.number, form.operator as string);
      setEditing(false);
      await load();
      Alert.alert(
        "Demande envoyée",
        "Ton nouveau numéro sera utilisé après validation par l'administrateur. Ton ancien numéro reste actif d'ici là."
      );
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Impossible d'enregistrer la demande");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Erreur", error.message);
    // Pas de redirection ici : le _layout des onglets renvoie vers la connexion
    // dès que la session disparaît.
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-orange-100">
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-orange-100"
      contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 48 }}
    >
      <Text className="text-2xl font-bold text-orange-800 mb-1">Mon profil</Text>
      <Text className="text-gray-600 mb-6">{email}</Text>

      {role === "agent" && (
        <View className="bg-orange-700 rounded-3xl p-6 mb-6">
          <Text className="text-white font-semibold text-lg mb-4">Numéro de paiement</Text>

          {details?.payment_phone ? (
            <>
              <Text className="text-orange-200 text-sm">Numéro actuel</Text>
              <Text className="text-white font-bold text-xl">{details.payment_phone}</Text>
              <Text className="text-orange-200 mt-1 mb-4">
                {details.payment_operator ?? "Opérateur non renseigné"}
              </Text>
            </>
          ) : (
            <Text className="text-orange-200 mb-4">
              Aucun numéro de paiement enregistré pour le moment.
            </Text>
          )}

          {details?.pending_payment_phone && (
            <View className="bg-white rounded-2xl p-4 mb-4">
              <Text className="text-orange-800 font-bold mb-1">Changement en attente de validation</Text>
              <Text className="text-gray-700">
                Nouveau numéro : {details.pending_payment_phone}
                {details.pending_payment_operator ? ` (${details.pending_payment_operator})` : ""}
              </Text>
              <Text className="text-gray-500 text-sm mt-2">
                Ton ancien numéro reste actif jusqu'à la confirmation de l'administrateur.
              </Text>
            </View>
          )}

          {!editing ? (
            <Pressable onPress={startEditing} className="bg-white rounded-xl p-4">
              <Text className="text-center font-bold text-orange-800">Modifier le numéro</Text>
            </Pressable>
          ) : (
            <>
              <PaymentPhoneInput value={form} onChange={setForm} />
              <Pressable
                onPress={handleSave}
                disabled={busy}
                className={`rounded-xl p-4 mt-6 ${busy ? "bg-orange-300" : "bg-orange-800"}`}
              >
                <Text className="text-center font-bold text-white">
                  {busy ? "Envoi..." : "Envoyer la demande de changement"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setEditing(false)}
                disabled={busy}
                className="rounded-xl p-4 mt-3 border border-white/60"
              >
                <Text className="text-center font-semibold text-white">Annuler</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
      {role === "agent" && <DepositNumbers />}
      <Pressable onPress={handleSignOut} className="w-full rounded-xl bg-orange-800 p-4">
        <Text className="text-white text-center font-bold text-lg">Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}