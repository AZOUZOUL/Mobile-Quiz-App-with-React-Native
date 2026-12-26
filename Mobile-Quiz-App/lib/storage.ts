import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "./supabase";

export const PHOTOS_BUCKET = "eshu-photos";

// Ouvre la galerie et renvoie la photo choisie (null si annulé)
export async function pickImage(): Promise<ImagePicker.ImagePickerAsset | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Autorisation de la galerie refusée");

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
  });

  if (result.canceled) return null;
  return result.assets[0];
}

// Convertit du base64 en octets, sans dépendance supplémentaire
function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Envoie la photo dans le dossier du client et renvoie le chemin (pas une URL publique)
export async function uploadPhoto(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vous devez être connecté");

  const isPng =
    asset.mimeType === "image/png" || asset.uri.toLowerCase().endsWith(".png");
  const ext = isPng ? "png" : "jpg";
  const contentType = isPng ? "image/png" : "image/jpeg";
  const path = `${user.id}/${Date.now()}.${ext}`;

  // 1. Lecture du fichier sous forme de texte base64
  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // 2. Conversion en octets, puis envoi
  const bytes = base64ToBytes(base64);

  const { error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(path, bytes, { contentType, upsert: false });

  if (error) throw error;
  return path;
}

// Crée un lien temporaire (1 heure) pour afficher une photo privée
export async function getPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .createSignedUrl(path, 3600);

  if (error) throw error;
  return data.signedUrl;
}

// Envoie la photo du reçu ou du colis dans le dossier de la mission
export async function uploadMissionPhoto(
  missionId: string,
  kind: "receipt" | "delivery",
  asset: ImagePicker.ImagePickerAsset
): Promise<string> {
  const isPng =
    asset.mimeType === "image/png" || asset.uri.toLowerCase().endsWith(".png");
  const ext = isPng ? "png" : "jpg";
  const contentType = isPng ? "image/png" : "image/jpeg";
  const path = `missions/${missionId}/${kind}-${Date.now()}.${ext}`;

  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const { error } = await supabase.storage
    .from(PHOTOS_BUCKET)
    .upload(path, base64ToBytes(base64), { contentType, upsert: false });

  if (error) throw error;
  return path;
}