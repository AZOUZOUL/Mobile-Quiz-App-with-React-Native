import { Text, View, TextInput, Pressable, Alert, ScrollView, Image } from "react-native";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import type { ComponentProps } from "react";
import { supabase } from "../lib/supabase";
import PaymentPhoneInput from "../components/PaymentPhoneInput";
import type { PaymentValue } from "../components/PaymentPhoneInput";
import {
  DEFAULT_DIAL,
  validatePaymentPhone,
  createAgentPaymentDetails,
} from "../lib/payment";

const logo = require("../assets/icon.png");

type Role = "client" | "agent";

// Champ de saisie : libellé au-dessus, boîte blanche arrondie
function Field({
  label,
  ...inputProps
}: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View className="mb-5">
      <Text className="text-white font-semibold mb-2">{label}</Text>
      <TextInput
        className="bg-white rounded-xl px-4 py-3 text-base text-gray-800"
        placeholderTextColor="#9ca3af"
        {...inputProps}
      />
    </View>
  );
}

// Carte de choix du rôle
function RoleCard({
  label,
  description,
  selected,
  onPress,
  marginLeft = 0,
}: {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  marginLeft?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1, marginLeft }}
      className={`rounded-xl p-4 border-2 ${
        selected ? "bg-white border-white" : "bg-orange-700 border-orange-300"
      }`}
    >
      <Text
        className={`font-bold text-center mb-1 ${
          selected ? "text-orange-700" : "text-white"
        }`}
      >
        {label}
      </Text>
      <Text
        className={`text-xs text-center ${
          selected ? "text-gray-600" : "text-orange-200"
        }`}
      >
        {description}
      </Text>
    </Pressable>
  );
}

export default function RegisterScreen() {
  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [role, setRole] = useState<Role>("client");
  const [payment, setPayment] = useState<PaymentValue>({
    dial: DEFAULT_DIAL,
    number: "",
    operator: null,
  });
  const [loading, setLoading] = useState<boolean>(false);
  const router = useRouter();

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      return Alert.alert("Erreur", "Veuillez remplir tous les champs");
    }

    // Le numéro de paiement est obligatoire pour un agent
    if (role === "agent") {
      const paymentError = validatePaymentPhone(payment.dial, payment.number, payment.operator);
      if (paymentError) {
        return Alert.alert("Erreur", paymentError);
      }
    }

    setLoading(true);

    try {
      // 1. Création du compte d'authentification
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      const userId = data.user?.id;
      if (userId) {
        // 2. Ligne profil avec le rôle choisi
        const { error: profileError } = await supabase.from("profiles").insert({
          id: userId,
          full_name: fullName.trim(),
          role,
        });
        if (profileError) throw profileError;

        // 3. Pour un agent : numéro et opérateur de paiement
        if (role === "agent") {
          await createAgentPaymentDetails(
            userId,
            payment.dial,
            payment.number,
            payment.operator as string
          );
        }
      }

      Alert.alert("Succès", "Compte créé avec succès ! Vous pouvez vous connecter.");
      router.replace("/");
    } catch (err: any) {
      Alert.alert("Erreur", err.message || "Une erreur inattendue s'est produite");
      setLoading(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-orange-600"
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}
    >
      {/* Logo */}
      <View className="items-center mb-4">
        <View className="w-20 h-20 rounded-3xl bg-cream items-center justify-center border-2 border-orange-300 overflow-hidden">
          <Image source={logo} style={{ width: 64, height: 64 }} resizeMode="contain" />
        </View>
      </View>

      <Text className="text-3xl font-bold text-white text-center mb-2">Inscription</Text>
      <Text className="text-orange-200 text-center mb-6">
        Crée ton compte pour commencer
      </Text>

      {/* Cadre qui regroupe tout le formulaire */}
      <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6">
        <Field
          label="Nom complet"
          placeholder="Prénom Nom"
          value={fullName}
          onChangeText={setFullName}
        />

        <Field
          label="Adresse email"
          placeholder="exemple@domaine.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Field
          label="Mot de passe"
          placeholder="Mot de passe"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <Text className="text-white font-semibold mb-2">Je m'inscris en tant que</Text>
        <View className="flex-row mb-6">
          <RoleCard
            label="Client"
            description="J'achète des produits"
            selected={role === "client"}
            onPress={() => setRole("client")}
          />
          <RoleCard
            label="Agent de liaison"
            description="J'aide les acheteurs"
            selected={role === "agent"}
            onPress={() => setRole("agent")}
            marginLeft={12}
          />
        </View>

        {/* Numéro de paiement : seulement pour un agent */}
        {role === "agent" && (
          <View className="mb-6">
            <PaymentPhoneInput value={payment} onChange={setPayment} />
            <Text className="text-orange-200 text-xs mt-3">
              Ce numéro sera communiqué au client pour qu'il te paie après accord sur le prix.
            </Text>
          </View>
        )}

        <Pressable
          className={`rounded-xl p-4 ${loading ? "bg-orange-300" : "bg-orange-800"}`}
          disabled={loading}
          onPress={handleRegister}
        >
          <Text className="text-white text-center font-bold text-lg">
            {loading ? "Création du compte..." : "S'inscrire"}
          </Text>
        </Pressable>
      </View>

      <Text className="text-center mt-6 text-orange-200">
        Vous avez déjà un compte ?{" "}
        <Link href="/">
          <Text className="text-white font-bold underline">Se connecter</Text>
        </Link>
      </Text>
    </ScrollView>
  );
}