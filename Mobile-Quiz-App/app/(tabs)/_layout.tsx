import { Tabs, Redirect } from "expo-router";
import { Ionicons, MaterialIcons, FontAwesome5 } from "@expo/vector-icons";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "../../lib/AuthProvider";

export default function TabScreen() {
  const { session, loading } = useAuth();

  // 1. D'abord attendre la vérification de la session
  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-orange-100">
        <ActivityIndicator size="large" color="#f97316" />
      </View>
    );
  }

  // 2. Ensuite seulement, rediriger si personne n'est connecté
  if (!session) {
    return <Redirect href="/" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#f97316",
        tabBarInactiveTintColor: "gray",
        tabBarShowLabel: false,
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#ffedd5",
          borderTopColor: "#ffedd5",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ focused }) => (
            <Ionicons name="home" size={24} color={focused ? "#f97316" : "gray"} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          tabBarIcon: ({ focused }) => (
            <MaterialIcons name="leaderboard" size={24} color={focused ? "#f97316" : "gray"} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          tabBarIcon: ({ focused }) => (
            <FontAwesome5 name="user-alt" size={24} color={focused ? "#f97316" : "gray"} />
          ),
        }}
      />
    </Tabs>
  );
}