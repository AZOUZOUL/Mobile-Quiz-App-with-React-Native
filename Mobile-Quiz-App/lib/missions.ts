import { supabase } from "./supabase";

export type MissionStatus =
  | "requested"
  | "accepted"
  | "merchant_contacted"
  | "goods_collected"
  | "payment_pending"
  | "paid"
  | "shipped"
  | "completed"
  | "cancelled"
  | "disputed";

export type Mission = {
  id: string;
  status: MissionStatus;
  product_description: string;
  product_link: string | null;
  agreed_price: number | null;
  currency: string | null;
  created_at: string;
};

// Libellés affichés à l'utilisateur, en français
export const STATUS_LABELS: Record<MissionStatus, string> = {
  requested: "Demande envoyée",
  accepted: "Agent trouvé",
  merchant_contacted: "Commerçant contacté",
  goods_collected: "Marchandise récupérée",
  payment_pending: "Paiement en cours",
  paid: "Payée",
  shipped: "Expédiée",
  completed: "Terminée",
  cancelled: "Annulée",
  disputed: "En litige",
};

// Liste des missions du client connecté (la règle RLS limite déjà aux siennes)
export async function fetchMyMissions(): Promise<Mission[]> {
  const { data, error } = await supabase
    .from("missions")
    .select("id, status, product_description, product_link, agreed_price, currency, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Mission[];
}

export type NewMissionInput = {
  product_description: string;
  product_link?: string;
  merchant_name?: string;
  meeting_place?: string;
  agreed_price?: number;
  product_photo_url?: string;
};

// Crée une demande : le statut "requested" et l'absence d'agent sont imposés par la base
export async function createMission(input: NewMissionInput) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vous devez être connecté");

  const { error } = await supabase
    .from("missions")
    .insert({ client_id: user.id, ...input });

  if (error) throw error;
}

export type MissionDetail = Mission & {
  agent_id: string | null;
  merchant_name: string | null;
  meeting_place: string | null;
  updated_at: string;
  product_photo_url: string | null;
  receipt_photo_url: string | null;
  delivery_photo_url: string | null;
  client_id: string;
};

// Lit une mission précise (la règle RLS refuse si elle n'appartient pas à l'utilisateur)
export async function fetchMissionById(id: string): Promise<MissionDetail | null> {
  const { data, error } = await supabase
    .from("missions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data as MissionDetail | null;
}