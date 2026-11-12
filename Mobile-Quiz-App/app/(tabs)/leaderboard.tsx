import { View, Text } from "react-native";

export default function LeaderboardScreen() {
  return (
    <View className="flex-1 justify-center items-center bg-orange-100">
      <Text className="text-2xl font-bold text-orange-800">Classement</Text>
      <Text className="mt-2 text-gray-600">Bientôt : le top 10</Text>
    </View>
  );
}