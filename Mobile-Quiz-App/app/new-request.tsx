import { useState } from "react";
import type { ComponentProps } from "react";
import { Text, View, TextInput, Pressable, Alert, ScrollView, Image, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { createMission } from "../lib/missions";
import { pickImage, uploadPhoto } from "../lib/storage";

// Champ de saisie : même style que la connexion et l'inscription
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

export default function NewRequestScreen() {
  const router = useRouter();
  const [description, setDescription] = useState<string>("");
  const [link, setLink] = useState<string>("");
  const [merchant, setMerchant] = useState<string>("");
  const [place, setPlace] = useState<string>("");
  const [price, setPrice] = useState<string>("");
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handlePickPhoto = async () => {
    try {
      const asset = await pickImage();
      if (asset) setPhoto(asset);
    } catch (e: any) {
      Alert.alert("Erreur", e.message);
    }
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      return Alert.alert("Erreur", "Décris le produit recherché");
    }

    const priceNumber = price.trim()
      ? Number(price.replace(/\s/g, "").replace(",", "."))
      : undefined;
    if (priceNumber !== undefined && isNaN(priceNumber)) {
      return Alert.alert("Erreur", "Le prix doit être un nombre");
    }

    setLoading(true);
    try {
      // 1. Envoi de la photo (si elle existe), on récupère son chemin
      const photoPath = photo ? await uploadPhoto(photo) : undefined;

      // 2. Création de la demande avec ce chemin
      await createMission({
        product_description: description.trim(),
        product_link: link.trim() || undefined,
        merchant_name: merchant.trim() || undefined,
        meeting_place: place.trim() || undefined,
        agreed_price: priceNumber,
        product_photo_url: photoPath,
      });

      router.back();
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Impossible d'enregistrer la demande");
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <ScrollView
        className="flex-1 bg-orange-600"
        contentContainerStyle={{ padding: 24, paddingTop: 64, paddingBottom: 200 }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={() => router.back()} className="mb-6">
          <Text className="text-orange-200 font-semibold">← Retour</Text>
        </Pressable>

        <Text className="text-3xl font-bold text-white mb-2">Nouvelle demande</Text>
        <Text className="text-orange-200 mb-6">
          Décris ce que tu veux acheter. Un agent de ta zone prendra le relais.
        </Text>

        <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-6">
          <Field
            label="Produit recherché *"
            placeholder="Ex : Sac en cuir marron, taille M"
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <Text className="text-white font-semibold mb-2">Photo du produit</Text>
          {photo ? (
            <View className="mb-5 rounded-xl overflow-hidden">
              <Image source={{ uri: photo.uri }} style={{ width: "100%", height: 180 }} resizeMode="cover" />
              <Pressable onPress={() => setPhoto(null)} className="bg-white py-2">
                <Text className="text-center text-orange-700 font-semibold">Retirer la photo</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={handlePickPhoto}
              className="bg-white/20 border border-dashed border-white rounded-xl py-6 mb-5"
            >
              <Text className="text-white text-center font-semibold">+ Ajouter une photo</Text>
            </Pressable>
          )}

          <Field
            label="Lien ou référence du produit"
            placeholder="https://..."
            value={link}
            onChangeText={setLink}
            autoCapitalize="none"
            keyboardType="url"
          />

          <Field
            label="Nom du commerçant"
            placeholder="Facultatif"
            value={merchant}
            onChangeText={setMerchant}
          />

          <Field
            label="Lieu d'échange souhaité"
            placeholder="Ex : Marché de Dapoya"
            value={place}
            onChangeText={setPlace}
          />

          <Field
            label="Prix convenu (facultatif)"
            placeholder="Ex : 15000"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
          />

          <Pressable
            className={`rounded-xl p-4 mt-2 ${loading ? "bg-orange-300" : "bg-orange-800"}`}
            disabled={loading}
            onPress={handleSubmit}
          >
            <Text className="text-white text-center font-bold text-lg">
              {loading ? "Envoi en cours..." : "Envoyer la demande"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}