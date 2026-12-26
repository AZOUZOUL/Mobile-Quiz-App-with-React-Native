import { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { COUNTRIES, OPERATORS, getCountry } from "../lib/payment";

export type PaymentValue = {
  dial: string;
  number: string;
  operator: string | null;
};

type Props = {
  value: PaymentValue;
  onChange: (v: PaymentValue) => void;
};

export default function PaymentPhoneInput({ value, onChange }: Props) {
  const [showCountries, setShowCountries] = useState<boolean>(false);
  const country = getCountry(value.dial);

  return (
    <View>
      <Text className="text-white font-semibold mb-2">Numéro pour recevoir les paiements *</Text>

      <View className="flex-row items-stretch">
        {/* Indicatif, à gauche */}
        <Pressable
          onPress={() => setShowCountries((s) => !s)}
          className="bg-white rounded-xl px-3 justify-center mr-2"
        >
          <Text className="text-gray-800 font-bold">{country.dial} ▾</Text>
        </Pressable>

        {/* Numéro local, plus large */}
        <TextInput
          className="flex-1 bg-white rounded-xl px-4 py-3 text-base text-gray-800"
          placeholder={`${country.digits} chiffres`}
          placeholderTextColor="#9ca3af"
          keyboardType="phone-pad"
          maxLength={country.digits}
          value={value.number}
          onChangeText={(t) => onChange({ ...value, number: t.replace(/\D/g, "") })}
        />
      </View>

      {showCountries && (
        <ScrollView className="bg-white rounded-xl mt-2" style={{ maxHeight: 200 }}>
          {COUNTRIES.map((c) => (
            <Pressable
              key={c.dial}
              onPress={() => {
                onChange({ ...value, dial: c.dial, number: "" });
                setShowCountries(false);
              }}
              className="px-4 py-3 border-b border-gray-100"
            >
              <Text className="text-gray-800">
                {c.name} ({c.dial})
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <Text className="text-white font-semibold mt-5 mb-2">Opérateur *</Text>
      <View className="flex-row flex-wrap gap-2">
        {OPERATORS.map((op) => {
          const selected = value.operator === op;
          return (
            <Pressable
              key={op}
              onPress={() => onChange({ ...value, operator: op })}
              className={`rounded-xl px-4 py-2 border-2 ${
                selected ? "bg-white border-white" : "bg-orange-700 border-orange-300"
              }`}
            >
              <Text className={selected ? "text-orange-700 font-bold" : "text-white"}>{op}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}