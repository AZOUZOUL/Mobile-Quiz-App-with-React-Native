import { supabase } from "./supabase";
import type { MissionStatus } from "./missions";

export type HistoryItem = {
  id: string;
  client_id: string;
  agent_id: string | null;
  status: MissionStatus;
  product_description: string;
  currency: string | null;
  agreed_price: number | null;
  service_price: number | null;
  shipping_price: number | null;
  total_due: number | null;
  platform_commission: number | null;
  agent_net: number | null;
  payment_confirmed_at: string | null;
  created_at: string;
  other_name: string;
};

// Toutes les missions de l'utilisateur (la règle RLS limite déjà aux siennes),
// avec le nom de l'autre partie
export async function fetchHistory(myId: string): Promise<HistoryItem[]> {
  const { data, error } = await supabase
    .from("missions")
    .select(
      "id, client_id, agent_id, status, product_description, currency, agreed_price, service_price, shipping_price, total_due, platform_commission, agent_net, payment_confirmed_at, created_at"
    )
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = (data ?? []) as any[];

  const otherIds = [
    ...new Set(
      rows
        .map((r) => (r.client_id === myId ? r.agent_id : r.client_id))
        .filter((id): id is string => !!id)
    ),
  ];

  const names = new Map<string, string>();
  if (otherIds.length > 0) {
    const { data: profiles, error: pErr } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", otherIds);
    if (pErr) throw pErr;
    (profiles ?? []).forEach((p: any) => names.set(p.id, p.full_name ?? "Sans nom"));
  }

  return rows.map((r) => {
    const otherId = r.client_id === myId ? r.agent_id : r.client_id;
    return {
      ...r,
      other_name: (otherId && names.get(otherId)) || "—",
    } as HistoryItem;
  });
}