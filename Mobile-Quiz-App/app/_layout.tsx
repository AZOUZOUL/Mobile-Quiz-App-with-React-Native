import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import '../globals.css'; // Indispensable pour Tailwind CSS

import { useColorScheme } from '@/components/useColorScheme';
import AuthProvider from '../lib/AuthProvider'; // Gestionnaire de session Supabase
import NotificationBanner from "../components/NotificationBanner";
import NotificationCenter from "../components/NotificationCenter";


export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // L'ancre principale pointe vers 'index' (la page de connexion)
  anchor: 'index',
};

// Empêche le splash screen de se cacher automatiquement avant le chargement des polices
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* AuthProvider englobe toute la navigation pour propager l'état de connexion */}
      <AuthProvider>
        <NotificationBanner />
        <NotificationCenter />
        <Stack screenOptions={{ headerShown: false }}>
          {/* Écran des onglets (qui protège l'accès en interne si non connecté) */}
          <Stack.Screen name="(tabs)" />
          {/* Écrans de connexion et d'inscription */}
          <Stack.Screen name="index" />
          <Stack.Screen name="register" />
          <Stack.Screen name="new-request" />
          <Stack.Screen name="admin" />
          {/* Modale */}
          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        </Stack>
      </AuthProvider>
    </ThemeProvider>
  );
}