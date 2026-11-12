import { View, Text, Pressable, Alert } from "react-native";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../lib/AuthProvider";

export default function ProfileScreen() {
  const { session } = useAuth();

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Erreur", error.message);
    // Pas de redirection ici : le _layout des onglets renvoie vers la connexion
    // dès que la session disparaît.
  };

  return (
    <View className="flex-1 justify-center items-center bg-orange-100 px-6">
      <Text className="text-2xl font-bold text-orange-800 mb-2">Mon profil</Text>
      <Text className="text-gray-600 mb-8">{session?.user.email}</Text>

      <Pressable
        onPress={handleSignOut}
        className="w-full rounded-xl bg-orange-800 p-4"
      >
        <Text className="text-white text-center font-bold text-lg">Se déconnecter</Text>
      </Pressable>
    </View>
  );
}