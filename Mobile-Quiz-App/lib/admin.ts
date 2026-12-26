import { supabase } from "./supabase";
import { formatPrice } from "./format";
import { STATUS_LABELS } from "./missions";
import type { MissionStatus } from "./missions";

const MISSION_COLUMNS =
  "id, client_id, agent_id, status, product_description, currency, agreed_price, service_price, shipping_price, total_due, platform_commission, agent_net, delivery_requested, payment_proof_url, payment_proof_at, payment_confirmed_at, price_locked_at, created_at";

export type MissionRow = {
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
  delivery_requested: boolean;
  payment_proof_url: string | null;
  payment_proof_at: string | null;
  payment_confirmed_at: string | null;
  price_locked_at: string | null;
  created_at: string;
};

export type MissionEvent = {
  mission_id: string;
  actor_id: string | null;
  kind: string;
  payload: any;
  created_at: string;
};

export type Person = { id: string; name: string; email: string | null };

export type CommissionDetail = {
  id: string;
  amount: number;
  proof_url: string;
  declared_at: string;
  mission_id: string;
  agent_id: string;
  mission: MissionRow;
  client: Person;
  agent: Person;
  events: MissionEvent[];
  people: Record<string, string>; // identifiant -> nom affiché
};

export type ChatLine = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

export type TimelineItem = {
  at: string;
  label: string;
  detail: string;
  tone: "ok" | "warn" | "info";
};

export type AdminEmail = { email: string; added_by: string | null; confirmed_by: string | null };
export type AdminInvite = { id: string; email: string; invited_by: string };

// L'utilisateur connecté est-il administrateur ?
export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) throw error;
  return data === true;
}

// Retrouve l'e-mail de chaque identifiant (réservé aux administrateurs)
async function fetchEmails(ids: string[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(ids)];
  const pairs = await Promise.all(
    unique.map(async (id) => {
      const { data, error } = await supabase.rpc("admin_user_email", { p_id: id });
      return [id, error ? null : ((data as string | null) ?? null)] as [string, string | null];
    })
  );
  return new Map(pairs);
}

// Commissions déclarées, avec tout ce qui concerne la transaction
export async function fetchDeclaredCommissions(): Promise<CommissionDetail[]> {
  const { data: rows, error } = await supabase
    .from("commission_payments")
    .select("id, mission_id, agent_id, amount, proof_url, declared_at")
    .eq("status", "declared")
    .order("declared_at", { ascending: true });
  if (error) throw error;
  if (!rows || rows.length === 0) return [];

  const missionIds = rows.map((r) => r.mission_id);

  const { data: missions, error: mErr } = await supabase
    .from("missions")
    .select(MISSION_COLUMNS)
    .in("id", missionIds);
  if (mErr) throw mErr;
  const missionMap = new Map(
    ((missions ?? []) as unknown as MissionRow[]).map((m) => [m.id, m])
  );

  const { data: events, error: eErr } = await supabase
    .from("mission_events")
    .select("mission_id, actor_id, kind, payload, created_at")
    .in("mission_id", missionIds)
    .order("created_at", { ascending: true });
  if (eErr) throw eErr;

  const eventsByMission = new Map<string, MissionEvent[]>();
  for (const e of (events ?? []) as MissionEvent[]) {
    const list = eventsByMission.get(e.mission_id) ?? [];
    list.push(e);
    eventsByMission.set(e.mission_id, list);
  }

  const personIds = [
    ...rows.map((r) => r.agent_id),
    ...[...missionMap.values()].map((m) => m.client_id),
  ];
  const uniqueIds = [...new Set(personIds)];

  const { data: profiles, error: pErr } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", uniqueIds);
  if (pErr) throw pErr;

  const names = new Map<string, string>(
    (profiles ?? []).map((p) => [p.id as string, (p.full_name as string | null) ?? "Sans nom"])
  );
  const emails = await fetchEmails(uniqueIds);
  const people = Object.fromEntries(uniqueIds.map((id) => [id, names.get(id) ?? "Inconnu"]));

  const person = (id: string): Person => ({
    id,
    name: names.get(id) ?? "Inconnu",
    email: emails.get(id) ?? null,
  });

  return rows.flatMap((r) => {
    const mission = missionMap.get(r.mission_id);
    if (!mission) return [];
    return [
      {
        id: r.id,
        amount: Number(r.amount),
        proof_url: r.proof_url,
        declared_at: r.declared_at,
        mission_id: r.mission_id,
        agent_id: r.agent_id,
        mission,
        client: person(mission.client_id),
        agent: person(r.agent_id),
        events: eventsByMission.get(r.mission_id) ?? [],
        people,
      },
    ];
  });
}

// Messages du fil entre le client et l'agent assigné (consultation seulement)
export async function fetchThreadMessages(missionId: string, agentId: string): Promise<ChatLine[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_id, content, created_at")
    .eq("mission_id", missionId)
    .eq("thread_agent_id", agentId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ChatLine[];
}

// Transforme le journal technique en étapes lisibles
export function buildTimeline(d: CommissionDetail): TimelineItem[] {
  const cur = d.mission.currency;
  const money = (n: unknown) => formatPrice(n == null ? null : Number(n), cur);
  const who = (id: string | null) => (id ? d.people[id] ?? "Inconnu" : "Système");

  return d.events.map((e): TimelineItem => {
    const p = e.payload ?? {};
    const by = who(e.actor_id);

    switch (e.kind) {
      case "agent_offer_made":
        return {
          at: e.created_at,
          label: "Proposition de prestation",
          detail: `${by} propose ${money(p.service)}${p.shipping ? ` + expédition ${money(p.shipping)}` : ""}`,
          tone: "info",
        };
      case "agent_offer_rejected":
        return { at: e.created_at, label: "Proposition refusée", detail: `Par ${by}`, tone: "warn" };
      case "agent_offer_withdrawn":
        return { at: e.created_at, label: "Proposition retirée", detail: `Par ${by}`, tone: "warn" };
      case "price_locked":
        return {
          at: e.created_at,
          label: "Prix accepté par le client",
          detail: `Prestation ${money(p.service)} · commission ${money(p.commission)}`,
          tone: "ok",
        };
      case "released":
        return { at: e.created_at, label: "Acceptation annulée", detail: `Par ${by}`, tone: "warn" };
      case "status_changed":
        return {
          at: e.created_at,
          label: `Étape : ${STATUS_LABELS[p.to as MissionStatus] ?? p.to}`,
          detail: `Par ${by}`,
          tone: "info",
        };
      case "payment_proof_sent":
        return {
          at: e.created_at,
          label: "Capture du paiement envoyée",
          detail: `Par ${by}`,
          tone: "ok",
        };
      case "commission_declared":
        return {
          at: e.created_at,
          label: "Commission déclarée à Eshu",
          detail: `${money(p.amount)} · par ${by}`,
          tone: "info",
        };
      case "commission_confirmed":
        return {
          at: e.created_at,
          label: "Commission reçue",
          detail: `${money(p.amount)} · confirmée`,
          tone: "ok",
        };
      default:
        return { at: e.created_at, label: e.kind, detail: `Par ${by}`, tone: "info" };
    }
  });
}

export async function confirmCommission(id: string): Promise<void> {
  const { error } = await supabase.rpc("confirm_commission_payment", { p_id: id });
  if (error) throw error;
}

export async function fetchAdminEmails(): Promise<AdminEmail[]> {
  const { data, error } = await supabase
    .from("admin_emails")
    .select("email, added_by, confirmed_by")
    .order("email", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AdminEmail[];
}

export async function fetchPendingInvites(): Promise<AdminInvite[]> {
  const { data, error } = await supabase
    .from("admin_invites")
    .select("id, email, invited_by")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as AdminInvite[];
}

export async function proposeAdmin(email: string): Promise<void> {
  const { error } = await supabase.rpc("propose_admin", { p_email: email.trim().toLowerCase() });
  if (error) throw error;
}

export async function confirmAdminInvite(id: string): Promise<void> {
  const { error } = await supabase.rpc("confirm_admin", { p_invite_id: id });
  if (error) throw error;
}