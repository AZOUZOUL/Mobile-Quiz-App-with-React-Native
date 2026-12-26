import { Text, View, TextInput, Pressable, Alert, ScrollView, Image } from "react-native";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import type { ComponentProps } from "react";
import { supabase } from "../lib/supabase";
import { checkIsAdmin } from "../lib/admin";

const logo = require("../assets/icon.png");

// Champ de saisie : libellé au-dessus, boîte blanche arrondie
function Field({ label, ...inputProps }: { label: string } & ComponentProps<typeof TextInput>) {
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

export default function LoginScreen() {
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const router = useRouter();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      return Alert.alert("Erreur", "Veuillez remplir tous les champs");
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        Alert.alert("Erreur", error.message);
        setLoading(false);
        return;
      }

      // Administrateur : écran d'administration. Sinon : tableau de bord normal
      let admin = false;
      try {
        admin = await checkIsAdmin();
      } catch (e: any) {
        console.warn("Vérification admin :", e.message);
      }
      router.replace(admin ? ("/admin" as any) : ("/(tabs)/" as any));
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

      <Text className="text-3xl font-bold text-white text-center mb-2">Connexion</Text>
      <Text className="text-orange-200 text-center mb-6">Content de te revoir</Text>

      <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6">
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

        <Pressable
          className={`rounded-xl p-4 mt-2 ${loading ? "bg-orange-300" : "bg-orange-800"}`}
          disabled={loading}
          onPress={handleLogin}
        >
          <Text className="text-white text-center font-bold text-lg">
            {loading ? "Connexion en cours..." : "Se connecter"}
          </Text>
        </Pressable>
      </View>

      <Text className="text-center mt-6 text-orange-200">
        Vous n'avez pas de compte ?{" "}
        <Link href="/register">
          <Text className="text-white font-bold underline">S'inscrire</Text>
        </Link>
      </Text>
    </ScrollView>
  );
}