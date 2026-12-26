import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "./supabase";

export type CommissionPayment = {
  id: string;
  mission_id: string;
  amount: number;
  status: "declared" | "confirmed" | "rejected";
  declared_at: string;
  confirmed_at: string | null;
};

// Dernière déclaration de commission d'une mission (null si aucune)
export async function fetchCommissionForMission(missionId: string): Promise<CommissionPayment | null> {
  const { data, error } = await supabase
    .from("commission_payments")
    .select("id, mission_id, amount, status, declared_at, confirmed_at")
    .eq("mission_id", missionId)
    .order("declared_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as CommissionPayment | null;
}

// Choisit la capture, l'envoie dans le dossier de la commission, puis déclare le versement
export async function declareCommission(missionId: string): Promise<void> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
  });
  if (picked.canceled) return;

  const asset = picked.assets[0];
  const ext = asset.mimeType === "image/png" ? "png" : "jpg";
  const contentType = ext === "png" ? "image/png" : "image/jpeg";
  const path = `commissions/${missionId}/proof-${Date.now()}.${ext}`;

  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const { error: uploadError } = await supabase.storage
    .from("eshu-photos")
    .upload(path, bytes, { contentType, upsert: false });
  if (uploadError) throw uploadError;

  const { error } = await supabase.rpc("declare_commission_payment", {
    p_mission_id: missionId,
    p_path: path,
  });
  if (error) throw error;
}