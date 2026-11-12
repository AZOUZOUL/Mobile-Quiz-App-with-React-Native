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

// Demandes libres, que n'importe quel agent vérifié peut prendre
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

// Accepte une demande : la base refuse si elle a déjà été prise
export async function acceptMission(missionId: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vous devez être connecté");

  const { data, error } = await supabase
    .from("missions")
    .update({
      agent_id: user.id,
      status: "accepted",
      updated_at: new Date().toISOString(),
    })
    .eq("id", missionId)
    .is("agent_id", null)
    .eq("status", "requested")
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Cette demande a déjà été prise par un autre agent");
}

// Étape suivante pour l'agent. Le paiement est confirmé plus tard par le client.
export const NEXT_STATUS: Partial<Record<MissionStatus, MissionStatus>> = {
  accepted: "merchant_contacted",
  merchant_contacted: "goods_collected",
  goods_collected: "payment_pending",
  payment_pending: "paid",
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