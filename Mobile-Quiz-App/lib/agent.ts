import { supabase } from "./supabase";
import type { Mission, MissionStatus } from "./missions";

// Colonnes utiles pour les cartes de la liste
const COLUMNS =
  "id, status, product_description, product_link, agreed_price, currency, created_at";

// L'agent connecté est-il vérifié ?
export async function isMyAgentVerified(): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data, error } = await supabase
    .from("agent_details")
    .select("verified")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (error) throw error;
  return data?.verified === true;
}

// Demandes libres, que n'importe quel agent vérifié peut consulter et proposer
export async function fetchOpenMissions(): Promise<Mission[]> {
  const { data, error } = await supabase
    .from("missions")
    .select(COLUMNS)
    .is("agent_id", null)
    .eq("status", "requested")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Mission[];
}

// Missions déjà prises par l'agent connecté
export async function fetchAssignedMissions(): Promise<Mission[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("missions")
    .select(COLUMNS)
    .eq("agent_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Mission[];
}

// Étape suivante pour l'agent. Le paiement est confirmé plus tard par le client.
export const NEXT_STATUS: Partial<Record<MissionStatus, MissionStatus>> = {
  accepted: "merchant_contacted",
  merchant_contacted: "goods_collected",
  goods_collected: "payment_pending",
  paid: "shipped",
  shipped: "completed",
};

// Passe la mission à l'étape suivante (la base vérifie l'ordre)
export async function advanceMission(missionId: string, next: MissionStatus): Promise<void> {
  const { error } = await supabase.rpc("advance_mission", {
    p_mission_id: missionId,
    p_next: next,
  });
  if (error) throw error;
}

// Enregistre la photo du reçu ("receipt") ou du colis ("delivery")
export async function attachMissionPhoto(
  missionId: string,
  kind: "receipt" | "delivery",
  path: string
): Promise<void> {
  const { error } = await supabase.rpc("attach_mission_photo", {
    p_mission_id: missionId,
    p_kind: kind,
    p_path: path,
  });
  if (error) throw error;
}

// L'agent annule son acceptation : la demande redevient disponible
export async function releaseMission(missionId: string): Promise<void> {
  const { error } = await supabase.rpc("release_mission", { p_mission_id: missionId });
  if (error) throw error;
}

// L'agent confirme avoir reçu le paiement : passage à "Payée"
export async function confirmPaymentReceived(missionId: string): Promise<void> {
  const { error } = await supabase.rpc("advance_mission", {
    p_mission_id: missionId,
    p_next: "paid",
  });
  if (error) throw error;
}

export type BlockingMission = { id: string; product_description: string };

// Mission en cours qui empêche l'agent connecté de prendre une nouvelle demande (null si aucune)
export async function fetchMyBlockingMission(): Promise<BlockingMission | null> {
  const { data: id, error } = await supabase.rpc("my_blocking_mission");
  if (error) throw error;
  if (!id) return null;

  const { data, error: missionError } = await supabase
    .from("missions")
    .select("id, product_description")
    .eq("id", id as string)
    .maybeSingle();
  if (missionError) throw missionError;
  return data as BlockingMission | null;
}