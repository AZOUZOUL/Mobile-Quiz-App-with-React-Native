import { supabase } from "./supabase";

export type AppNotification = {
  id: string;
  mission_id: string;
  title: string;
  body: string;
  seen: boolean;
  created_at: string;
};

const COLUMNS = "id, mission_id, title, body, seen, created_at";

// Notifications non lues de l'utilisateur connecté, les plus récentes en premier
export async function fetchUnreadNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select(COLUMNS)
    .eq("read", false)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

// Écoute les nouvelles notifications de l'utilisateur
export function subscribeToNewNotifications(
  userId: string,
  onNew: (n: AppNotification) => void
) {
  // Nom unique à chaque abonnement, pour que deux composants ne partagent pas le même canal
  const channelName = `notif-${userId}-${Math.random().toString(36).slice(2)}`;

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => onNew(payload.new as AppNotification)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// Marque une notification comme lue
export async function markNotificationRead(id: string): Promise<void> {
  await supabase.from("notifications").update({ read: true }).eq("id", id);
}

// Marque comme lues toutes les notifications d'une même demande
export async function markMissionNotificationsRead(missionId: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("mission_id", missionId)
    .eq("read", false);
  if (error) throw error;
}

// Marque comme vues toutes les notifications non vues (remet le compteur à zéro)
export async function markNotificationsSeen(): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ seen: true })
    .eq("seen", false);
  if (error) throw error;
}