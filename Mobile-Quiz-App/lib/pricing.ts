import { supabase } from "./supabase";

// Doit rester identique à compute_commission() dans Supabase
export const COMMISSION_RATE = 0.1;
export const COMMISSION_MIN = 500;
export const COMMISSION_MAX = 15000;

export function computeCommission(service: number): number {
  const raw = Math.round(service * COMMISSION_RATE);
  return Math.min(Math.max(raw, COMMISSION_MIN), COMMISSION_MAX);
}

// L'agent propose sa prestation et l'expédition, sans être assigné
export async function proposeAgentOffer(missionId: string, service: number, shipping: number) {
  const { error } = await supabase.rpc("propose_agent_offer", {
    p_mission_id: missionId,
    p_service: service,
    p_shipping: shipping,
  });
  if (error) throw error;
}

// Le client accepte : l'agent est assigné et le prix est verrouillé
export async function acceptAgentOffer(missionId: string) {
  const { error } = await supabase.rpc("accept_agent_offer", { p_mission_id: missionId });
  if (error) throw error;
}

// Le client refuse la proposition
export async function rejectAgentOffer(missionId: string) {
  const { error } = await supabase.rpc("reject_agent_offer", { p_mission_id: missionId });
  if (error) throw error;
}

// L'agent retire sa propre proposition
export async function withdrawAgentOffer(missionId: string) {
  const { error } = await supabase.rpc("withdraw_agent_offer", { p_mission_id: missionId });
  if (error) throw error;
}