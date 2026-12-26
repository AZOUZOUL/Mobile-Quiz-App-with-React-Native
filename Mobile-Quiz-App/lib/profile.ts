import { supabase } from "./supabase";

export type Role = "client" | "agent";

export type Profile = {
  id: string;
  role: Role;
  full_name: string | null;
  city: string | null;
  country: string | null;
};

// Lit la ligne profiles de l'utilisateur connecté
export async function fetchMyProfile(): Promise<Profile | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, city, country")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;
  return data as Profile | null;
}