import { supabase } from "./supabase";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";

export type Country = { name: string; dial: string; digits: number };

// Nombre de chiffres du numéro local, sans l'indicatif. À vérifier avant la mise en ligne.
export const COUNTRIES: Country[] = [
  { name: "Burkina Faso", dial: "+226", digits: 8 },
  { name: "Côte d'Ivoire", dial: "+225", digits: 10 },
  { name: "Mali", dial: "+223", digits: 8 },
  { name: "Niger", dial: "+227", digits: 8 },
  { name: "Togo", dial: "+228", digits: 8 },
  { name: "Bénin", dial: "+229", digits: 8 },
  { name: "Sénégal", dial: "+221", digits: 9 },
  { name: "Ghana", dial: "+233", digits: 9 },
  { name: "Guinée", dial: "+224", digits: 9 },
];

export const DEFAULT_DIAL = "+226";

export const OPERATORS = ["Orange Money", "Moov Money", "Wave", "MTN MoMo", "Autre"];

export function getCountry(dial: string): Country {
  return COUNTRIES.find((c) => c.dial === dial) ?? COUNTRIES[0];
}

// Renvoie un message d'erreur, ou null si le numéro et l'opérateur sont valides
export function validatePaymentPhone(dial: string, number: string, operator: string | null): string | null {
  const c = getCountry(dial);
  if (!/^\d+$/.test(number) || number.length !== c.digits) {
    return `Le numéro doit contenir ${c.digits} chiffres pour ${c.name}`;
  }
  if (!operator) return "Choisis un opérateur";
  return null;
}

// Enregistre le numéro à l'inscription d'un agent (la ligne agent_details est créée ici)
export async function createAgentPaymentDetails(
  profileId: string,
  dial: string,
  number: string,
  operator: string
): Promise<void> {
  const { error } = await supabase.from("agent_details").insert({
    profile_id: profileId,
    payment_phone: dial + number,
    payment_country_code: dial,
    payment_operator: operator,
    verified: false,
  });
  if (error) throw error;
}

// Demande de changement : l'ancien numéro reste actif jusqu'à validation par l'administrateur
export async function requestPaymentPhoneChange(dial: string, number: string, operator: string): Promise<void> {
  const { error } = await supabase.rpc("request_payment_phone_change", {
    p_phone: dial + number,
    p_operator: operator,
  });
  if (error) throw error;
}

// Lit le numéro de l'agent d'une mission verrouillée (réservé au client de la mission)
export async function fetchAgentPaymentPhone(missionId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_mission_payment_phone", {
    p_mission_id: missionId,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

// Envoie la capture du paiement dans le dossier de la mission, puis l'enregistre
export async function sendPaymentProof(missionId: string): Promise<void> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
  });
  if (picked.canceled) return;

  const asset = picked.assets[0];
  const ext = asset.mimeType === "image/png" ? "png" : "jpg";
  const contentType = ext === "png" ? "image/png" : "image/jpeg";
  const path = `missions/${missionId}/payment-${Date.now()}.${ext}`;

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

  const { error } = await supabase.rpc("attach_payment_proof", {
    p_mission_id: missionId,
    p_path: path,
  });
  if (error) throw error;
}