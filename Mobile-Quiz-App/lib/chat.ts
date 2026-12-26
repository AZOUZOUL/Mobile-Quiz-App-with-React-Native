import { supabase } from "./supabase";

export type Message = {
  id: string;
  mission_id: string;
  thread_agent_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

const COLUMNS = "id, mission_id, thread_agent_id, sender_id, content, created_at";

// Historique d'un fil : une demande et un agent donnés
export async function fetchMessages(missionId: string, agentId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(COLUMNS)
    .eq("mission_id", missionId)
    .eq("thread_agent_id", agentId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return (data ?? []) as Message[];
}

// Envoie un message dans le fil de l'agent
export async function sendMessage(
  missionId: string,
  agentId: string,
  content: string
): Promise<Message> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vous devez être connecté");

  const { data, error } = await supabase
    .from("messages")
    .insert({ mission_id: missionId, thread_agent_id: agentId, sender_id: user.id, content })
    .select(COLUMNS)
    .single();

  if (error) throw error;
  return data as Message;
}

// Écoute les nouveaux messages du fil. Renvoie la fonction qui arrête l'écoute.
export function subscribeToMission(
  missionId: string,
  agentId: string,
  onMessage: (msg: Message) => void
) {
  const channelName = `mission-chat-${missionId}-${agentId}-${Math.random().toString(36).slice(2)}`;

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
      (payload) => {
        const msg = payload.new as Message;
        // Ignore les messages des autres fils de la même demande
        if (msg.thread_agent_id === agentId) onMessage(msg);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}