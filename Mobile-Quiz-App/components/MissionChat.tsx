import { useEffect, useRef, useState } from "react";
import type { ComponentRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useAuth } from "../lib/AuthProvider";
import { fetchMessages, sendMessage, subscribeToMission } from "../lib/chat";
import type { Message } from "../lib/chat";

type Props = {
  missionId: string;
  onFocusInput?: () => void; // Permet à l'écran parent de remonter le chat
};

export default function MissionChat({ missionId, onFocusInput }: Props) {
  const { session } = useAuth();
  const myId = session?.user.id;

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [text, setText] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let active = true;

    fetchMessages(missionId)
      .then((list) => {
        if (active) setMessages(list);
      })
      .catch((e) => Alert.alert("Erreur", e.message))
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsubscribe = subscribeToMission(missionId, (msg) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [missionId]);

  const handleSend = async () => {
    const content = text.trim();
    if (!content || sending) return;

    setSending(true);
    try {
      const sent = await sendMessage(missionId, content);
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setText("");
    } catch (e: any) {
      Alert.alert("Erreur", e.message || "Message non envoyé");
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="bg-orange-700/40 border border-orange-300 rounded-3xl p-4">
      <Text className="text-white font-semibold mb-3">Discussion</Text>

      {/* Zone des messages, hauteur fixe */}
      <View style={{ height: 260 }} className="mb-3">
        {loading ? (
          <ActivityIndicator color="#fed7aa" />
        ) : (
          <ScrollView
            ref={listRef}
            nestedScrollEnabled
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.length === 0 && (
              <Text className="text-orange-200 text-center mt-10">
                Aucun message pour le moment.
              </Text>
            )}

            {messages.map((m) => {
              const mine = m.sender_id === myId;
              return (
                <View
                  key={m.id}
                  style={{ maxWidth: "80%", alignSelf: mine ? "flex-end" : "flex-start" }}
                  className={`rounded-2xl px-4 py-2 mb-2 ${
                    mine ? "bg-white" : "bg-orange-900/50"
                  }`}
                >
                  <Text className={mine ? "text-gray-800" : "text-white"}>{m.content}</Text>
                  <Text className={`text-xs mt-1 ${mine ? "text-gray-500" : "text-orange-200"}`}>
                    {new Date(m.created_at).toLocaleTimeString("fr-FR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Zone de saisie, toujours visible */}
      <View className="flex-row items-end">
        <TextInput
          className="flex-1 bg-white rounded-xl px-4 py-3 text-base text-gray-800 mr-2 max-h-32"
          placeholder="Écris un message..."
          placeholderTextColor="#9ca3af"
          value={text}
          onChangeText={setText}
          onFocus={() => {
            // Attend que le clavier soit ouvert, puis remonte le chat
            setTimeout(() => onFocusInput?.(), 300);
          }}
          multiline
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || !text.trim()}
          className={`rounded-xl px-4 py-3 ${
            sending || !text.trim() ? "bg-orange-300" : "bg-orange-800"
          }`}
        >
          <Text className="text-white font-bold">Envoyer</Text>
        </Pressable>
      </View>
    </View>
  );
}