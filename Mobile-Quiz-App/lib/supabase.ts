import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

// Valeurs lues depuis ton fichier .env, avec tes valeurs en secours
const supabaseUrl = process.env.EXPO_PUBLIC_API_URL || "https://qsfxbizsqqnbupqnuwbu.supabase.co";
const supabaseAnonKey = process.env.EXPO_PUBLIC_API_KEY || "sb_publishable_2-m2OfbgmckauCKJA255jA_CKUB7OBD";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage, // Plus de limite de taille que SecureStore
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});