import { supabase } from "./supabase";

export type Message = {
  id: string;
  mission_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

// Historique des messages d'une mission, du plus ancien au plus récent
export async function fetchMessages(missionId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("id, mission_id, sender_id, content, created_at")
    .eq("mission_id", missionId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Message[];
}

// Envoie un message et renvoie la ligne créée
export async function sendMessage(missionId: string, content: string): Promise<Message> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vous devez être connecté");

  const { data, error } = await supabase
    .from("messages")
    .insert({ mission_id: missionId, sender_id: user.id, content })
    .select("id, mission_id, sender_id, content, created_at")
    .single();

  if (error) throw error;
  return data as Message;
}

// Écoute les nouveaux messages de la mission. Renvoie la fonction qui arrête l'écoute.
export function subscribeToMission(missionId: string, onMessage: (msg: Message) => void) {
  // Nom unique à chaque ouverture, pour éviter de réutiliser un canal déjà souscrit
  const channelName = `mission-chat-${missionId}-${Math.random().toString(36).slice(2)}`;
  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `mission_id=eq.${missionId}`,
      },
      (payload) => onMessage(payload.new as Message)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}