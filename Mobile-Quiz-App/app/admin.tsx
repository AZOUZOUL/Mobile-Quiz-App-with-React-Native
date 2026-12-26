import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  ScrollView,
  ActivityIndicator,
  Image,
  Modal,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "../lib/AuthProvider";
import { supabase } from "../lib/supabase";
import { formatPrice } from "../lib/format";
import { getPhotoUrl } from "../lib/storage";
import {
  checkIsAdmin,
  fetchDeclaredCommissions,
  confirmCommission,
  fetchThreadMessages,
  buildTimeline,
  fetchAdminEmails,
  fetchPendingInvites,
  proposeAdmin,
  confirmAdminInvite,
} from "../lib/admin";
import type {
  CommissionDetail,
  ChatLine,
  AdminEmail,
  AdminInvite,
  Person,
} from "../lib/admin";
import { STATUS_LABELS } from "../lib/missions";
import type { MissionRow } from "../lib/admin";
import AdminDepositSettings from "../components/AdminDepositSettings";

// ---------- Petits composants ----------

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <View className="bg-stone-800 border border-stone-700 rounded-3xl p-5 mb-5">{children}</View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text className="text-orange-300 text-xs font-bold uppercase tracking-widest mb-3">
      {children}
    </Text>
  );
}

function MoneyRow({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "strong" | "commission" | "net";
}) {
  const valueClass =
    tone === "strong"
      ? "text-white font-bold text-lg"
      : tone === "commission"
        ? "text-orange-300 font-bold"
        : tone === "net"
          ? "text-emerald-300 font-bold"
          : "text-stone-200";
  return (
    <View className="flex-row justify-between items-center py-2.5 border-b border-stone-700">
      <Text className="text-stone-400">{label}</Text>
      <Text className={valueClass}>{value}</Text>
    </View>
  );
}

function PersonBox({ role, person }: { role: string; person: Person }) {
  return (
    <View className="flex-1 bg-stone-900 border border-stone-700 rounded-2xl p-4">
      <Text className="text-stone-500 text-xs uppercase tracking-wider mb-1">{role}</Text>
      <Text className="text-white font-bold text-base" numberOfLines={1}>
        {person.name}
      </Text>
      <Text className="text-stone-400 text-xs mt-1" numberOfLines={1}>
        {person.email ?? "e-mail inconnu"}
      </Text>
    </View>
  );
}

// Capture (paiement ou commission), en vignette agrandissable
function ProofImage({ path, label }: { path: string | null; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (!path) return;
    getPhotoUrl(path)
      .then(setUrl)
      .catch((e) => console.warn("Capture :", e.message));
  }, [path]);

  return (
    <View className="flex-1">
      <Text className="text-stone-400 text-xs uppercase tracking-wider mb-2">{label}</Text>
      <Pressable
        disabled={!url}
        onPress={() => setFullscreen(true)}
        className="h-44 rounded-2xl overflow-hidden bg-stone-900 border border-stone-700 items-center justify-center"
      >
        {!path ? (
          <Text className="text-stone-500 text-sm">Aucune capture</Text>
        ) : url ? (
          <Image source={{ uri: url }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        ) : (
          <ActivityIndicator color="#fdba74" />
        )}
      </Pressable>
      {url && <Text className="text-stone-500 text-xs mt-1 text-center">Toucher pour agrandir</Text>}

      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View className="flex-1 bg-black/95 justify-center">
          <Pressable
            onPress={() => setFullscreen(false)}
            className="absolute top-14 right-5 z-10 bg-white/20 rounded-full px-4 py-2"
          >
            <Text className="text-white font-bold">Fermer</Text>
          </Pressable>
          {url && (
            <Image source={{ uri: url }} style={{ width, height: height * 0.8 }} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </View>
  );
}

// Historique de la mission : seulement les étapes clés, en ordre chronologique
function Timeline({ items }: { items: ReturnType<typeof buildTimeline> }) {
  const dot = { ok: "bg-emerald-400", warn: "bg-red-300", info: "bg-orange-300" } as const;
  return (
    <View>
      {items.map((it, i) => (
        <View key={i} className="flex-row">
          <View className="items-center mr-4">
            <View className={`w-3 h-3 rounded-full mt-1.5 ${dot[it.tone]}`} />
            {i < items.length - 1 && <View className="w-0.5 flex-1 bg-stone-700" />}
          </View>
          <View className="flex-1 pb-4">
            <Text className="text-white font-semibold">{it.label}</Text>
            <Text className="text-stone-400 text-sm">{it.detail}</Text>
            <Text className="text-stone-500 text-xs mt-0.5">
              {new Date(it.at).toLocaleString("fr-FR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

// Discussion : chargée seulement quand on la demande
function ChatPanel({ c }: { c: CommissionDetail }) {
  const [lines, setLines] = useState<ChatLine[] | null>(null);

  useEffect(() => {
    fetchThreadMessages(c.mission_id, c.agent_id)
      .then(setLines)
      .catch((e) => Alert.alert("Erreur", e.message));
  }, [c.mission_id, c.agent_id]);

  if (!lines) return <ActivityIndicator color="#fdba74" />;
  if (lines.length === 0) {
    return <Text className="text-stone-500 text-center py-4">Aucun message dans cette discussion.</Text>;
  }

  return (
    <View className="bg-stone-900 rounded-2xl p-3">
      {lines.map((l) => {
        const fromAgent = l.sender_id === c.agent_id;
        return (
          <View
            key={l.id}
            className={`max-w-[80%] rounded-2xl px-3 py-2 mb-2 ${
              fromAgent ? "bg-stone-700 self-start" : "bg-orange-800 self-end"
            }`}
          >
            <Text className="text-stone-400 text-xs mb-0.5">
              {fromAgent ? c.agent.name : c.client.name}
            </Text>
            <Text className="text-white">{l.content}</Text>
            <Text className="text-stone-400 text-[10px] mt-1">
              {new Date(l.created_at).toLocaleString("fr-FR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// ---------- Carte d'une transaction ----------

function CommissionCard({ c, onDone }: { c: CommissionDetail; onDone: () => void }) {
  const m = c.mission;
  const cur = m.currency;
  const [showChat, setShowChat] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const timeline = buildTimeline(c);

  const handleConfirm = () =>
    Alert.alert(
      "Confirmer la réception",
      `Confirmes-tu avoir reçu ${formatPrice(c.amount, cur)} de ${c.agent.name} ?`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Confirmer",
          onPress: async () => {
            setBusy(true);
            try {
              await confirmCommission(c.id);
              onDone();
            } catch (e: any) {
              Alert.alert("Erreur", e.message);
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );

  return (
    <View className="bg-stone-800 border border-stone-700 rounded-3xl p-5 mb-5">
      {/* En-tête */}
      <View className="flex-row justify-between items-start mb-4">
        <View className="flex-1 pr-3">
          <Text className="text-white font-bold text-lg" numberOfLines={2}>
            {m.product_description}
          </Text>
          <Text className="text-stone-500 text-xs mt-1">
            Mission du {new Date(m.created_at).toLocaleDateString("fr-FR")} · {STATUS_TEXT(m.status)}
          </Text>
        </View>
        <View className="bg-orange-500/20 border border-orange-400 rounded-full px-3 py-1">
          <Text className="text-orange-300 text-xs font-bold">À CONFIRMER</Text>
        </View>
      </View>

      {/* Acteurs */}
      <View className="flex-row gap-3 mb-5">
        <PersonBox role="Agent" person={c.agent} />
        <PersonBox role="Client" person={c.client} />
      </View>

      {/* Montants */}
      <SectionTitle>Montants</SectionTitle>
      <View className="mb-5">
        <MoneyRow label="Produit" value={formatPrice(m.agreed_price, cur)} />
        <MoneyRow label="Prestation de l'agent" value={formatPrice(m.service_price, cur)} />
        {m.delivery_requested && (
          <MoneyRow label="Expédition" value={formatPrice(m.shipping_price, cur)} />
        )}
        <MoneyRow label="Total payé par le client" value={formatPrice(m.total_due, cur)} tone="strong" />
        <MoneyRow label="Commission Eshu" value={formatPrice(m.platform_commission, cur)} tone="commission" />
        <MoneyRow label="Gain net de l'agent" value={formatPrice(m.agent_net, cur)} tone="net" />
      </View>

      {/* Preuves */}
      <SectionTitle>Preuves</SectionTitle>
      <View className="flex-row gap-3 mb-5">
        <ProofImage path={m.payment_proof_url} label="Client → agent" />
        <ProofImage path={c.proof_url} label="Agent → Eshu" />
      </View>

      {/* Points clés */}
      <SectionTitle>Points clés</SectionTitle>
      <View className="mb-4">
        {timeline.length === 0 ? (
          <Text className="text-stone-500">Aucun événement enregistré.</Text>
        ) : (
          <Timeline items={timeline} />
        )}
      </View>

      {/* Discussion, masquée par défaut */}
      <Pressable
        onPress={() => setShowChat((s) => !s)}
        className="rounded-xl p-3 border border-stone-600 mb-3"
      >
        <Text className="text-center font-semibold text-stone-200">
          {showChat ? "Masquer la discussion" : "Voir la discussion avec l'agent"}
        </Text>
      </Pressable>
      {showChat && (
        <View className="mb-4">
          <ChatPanel c={c} />
        </View>
      )}

      {/* Action */}
      <Pressable
        onPress={handleConfirm}
        disabled={busy}
        className={`rounded-xl p-4 ${busy ? "bg-orange-300" : "bg-orange-600"}`}
      >
        <Text className="text-white text-center font-bold">
          {busy ? "En cours..." : "J'ai bien reçu la commission"}
        </Text>
      </Pressable>
    </View>
  );
}

// Libellé court du statut de mission
function STATUS_TEXT(status: MissionRow["status"]): string {
  return STATUS_LABELS[status] ?? status;
}

// ---------- Écran ----------

export default function AdminScreen() {
  const { session } = useAuth();
  const myEmail = session?.user.email?.toLowerCase() ?? "";

  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [commissions, setCommissions] = useState<CommissionDetail[]>([]);
  const [admins, setAdmins] = useState<AdminEmail[]>([]);
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [newEmail, setNewEmail] = useState<string>("");

  const load = async () => {
    try {
      const admin = await checkIsAdmin();
      setIsAdmin(admin);
      if (!admin) return;

      const [c, a, i] = await Promise.all([
        fetchDeclaredCommissions(),
        fetchAdminEmails(),
        fetchPendingInvites(),
      ]);
      setCommissions(c);
      setAdmins(a);
      setInvites(i);
    } catch (e: any) {
      console.warn("Administration :", e.message);
      setIsAdmin(false);
      Alert.alert("Erreur", e.message || "Impossible de charger l'administration");
    }
  };

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => Alert.alert("Erreur", e.message));
    }, [])
  );

  const totalDue = commissions.reduce((sum, c) => sum + c.amount, 0);

  const handlePropose = async () => {
    if (!newEmail.trim()) return Alert.alert("Erreur", "Indique une adresse e-mail");
    try {
      await proposeAdmin(newEmail);
      setNewEmail("");
      Alert.alert("Proposition envoyée", "Un autre administrateur doit la confirmer.");
      await load();
    } catch (e: any) {
      Alert.alert("Erreur", e.message);
    }
  };

  const handleConfirmInvite = async (id: string) => {
    try {
      await confirmAdminInvite(id);
      await load();
    } catch (e: any) {
      Alert.alert("Erreur", e.message);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/");
  };

  if (isAdmin === null) {
    return (
      <View className="flex-1 justify-center items-center bg-stone-900">
        <ActivityIndicator size="large" color="#fdba74" />
      </View>
    );
  }

  if (!isAdmin) {
    return (
      <View className="flex-1 justify-center items-center bg-stone-900 px-6">
        <Text className="text-white text-center mb-6">Accès réservé aux administrateurs.</Text>
        <Pressable onPress={() => router.replace("/")} className="bg-orange-700 rounded-xl px-6 py-3">
          <Text className="text-white font-bold">Retour</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-stone-900"
      contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 56 }}
    >
      {/* En-tête */}
      <Text className="text-orange-300 text-xs font-bold uppercase tracking-widest">Eshu</Text>
      <Text className="text-white text-3xl font-bold mt-1">Administration</Text>
      <Text className="text-stone-500 mb-6">{myEmail}</Text>

      {/* Indicateurs */}
      <View className="flex-row gap-3 mb-6">
        <View className="flex-1 bg-stone-800 border border-stone-700 rounded-2xl p-4">
          <Text className="text-stone-400 text-xs uppercase tracking-wider">À confirmer</Text>
          <Text className="text-white text-2xl font-bold mt-1">{commissions.length}</Text>
        </View>
        <View className="flex-1 bg-stone-800 border border-stone-700 rounded-2xl p-4">
          <Text className="text-stone-400 text-xs uppercase tracking-wider">À percevoir</Text>
          <Text className="text-orange-300 text-2xl font-bold mt-1">
            {formatPrice(totalDue, "XOF")}
          </Text>
        </View>
      </View>

      {/* Commissions */}
      <SectionTitle>Commissions déclarées</SectionTitle>
      {commissions.length === 0 ? (
        <Panel>
          <Text className="text-stone-400 text-center py-4">Aucune commission en attente.</Text>
        </Panel>
      ) : (
        commissions.map((c) => <CommissionCard key={c.id} c={c} onDone={load} />)
      )}

      {/* Invitations */}
      <View className="mt-4">
        <SectionTitle>Invitations en attente</SectionTitle>
        {invites.length === 0 ? (
          <Panel>
            <Text className="text-stone-400">Aucune invitation en attente.</Text>
          </Panel>
        ) : (
          invites.map((i) => (
            <Panel key={i.id}>
              <Text className="text-white font-bold">{i.email}</Text>
              <Text className="text-stone-400 text-sm mb-3">Proposé par {i.invited_by}</Text>
              {i.invited_by !== myEmail ? (
                <Pressable onPress={() => handleConfirmInvite(i.id)} className="bg-orange-600 rounded-xl p-3">
                  <Text className="text-white text-center font-bold">Confirmer cet administrateur</Text>
                </Pressable>
              ) : (
                <Text className="text-stone-500">En attente de confirmation par un autre administrateur.</Text>
              )}
            </Panel>
          ))
        )}
      </View>

      {/* Administrateurs */}
      <SectionTitle>Administrateurs</SectionTitle>
      <Panel>
        {admins.map((a, idx) => (
          <View
            key={a.email}
            className={`py-3 ${idx < admins.length - 1 ? "border-b border-stone-700" : ""}`}
          >
            <Text className="text-white font-semibold">
              {a.email} {a.email === myEmail ? "· toi" : ""}
            </Text>
            <Text className="text-stone-500 text-xs mt-0.5">Confirmé par {a.confirmed_by ?? "—"}</Text>
          </View>
        ))}
      </Panel>
      
      <SectionTitle>Numéro de dépôt</SectionTitle>
      <AdminDepositSettings />
      {/* Proposer */}
      <SectionTitle>Proposer un administrateur</SectionTitle>
      <Panel>
        <TextInput
          className="bg-stone-900 border border-stone-700 rounded-xl px-4 py-3 text-base text-white mb-3"
          placeholder="exemple@domaine.com"
          placeholderTextColor="#78716c"
          autoCapitalize="none"
          keyboardType="email-address"
          value={newEmail}
          onChangeText={setNewEmail}
        />
        <Pressable onPress={handlePropose} className="bg-orange-600 rounded-xl p-4">
          <Text className="text-white text-center font-bold">Envoyer la proposition</Text>
        </Pressable>
      </Panel>

      <Pressable onPress={handleSignOut} className="rounded-xl p-4 mt-4 border border-stone-600">
        <Text className="text-center font-semibold text-stone-300">Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}