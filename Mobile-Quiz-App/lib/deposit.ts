import { supabase } from "./supabase";

export type DepositNumber = {
  label: string;
  phone: string;
  operator: string | null;
};

// Numéros de dépôt de tous les administrateurs (pour les agents)
export async function fetchDepositNumbers(): Promise<DepositNumber[]> {
  const { data, error } = await supabase.rpc("list_deposit_numbers");
  if (error) throw error;
  return ((data ?? []) as any[]).map((r) => ({
    label: r.dep_label,
    phone: r.dep_phone,
    operator: r.dep_operator,
  }));
}

// Le numéro de l'administrateur connecté (null si aucun)
export async function fetchMyDepositNumber(): Promise<DepositNumber | null> {
  const { data, error } = await supabase.rpc("get_my_deposit_number");
  if (error) throw error;
  const row = ((data ?? []) as any[])[0];
  if (!row) return null;
  return { label: row.dep_label, phone: row.dep_phone, operator: row.dep_operator };
}

export async function saveMyDepositNumber(
  label: string,
  dial: string,
  number: string,
  operator: string
): Promise<void> {
  const { error } = await supabase.rpc("save_my_deposit_number", {
    p_label: label,
    p_phone: dial + number,
    p_operator: operator,
  });
  if (error) throw error;
}