import React, { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'expo-router';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuthStore } from '../src/store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/utils/api';

export default function AuthCallback() {
  const router = useRouter();
  const pathname = usePathname();
  const hasProcessed = useRef(false);
  const { setUser } = useAuthStore();

  useEffect(() => {
    // CRITICAL: Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        // Check for session_id in hash
        if (typeof window !== 'undefined') {
          const hash = window.location.hash;
          const params = new URLSearchParams(hash.substring(1));
          const sessionId = params.get('session_id');

          if (sessionId) {
            // Exchange session_id for session_token
            const response = await api.post('/auth/session', { session_id: sessionId });
            const userData = response.data;

            // Store session token
            await AsyncStorage.setItem('session_token', userData.session_token || 'temp_token');
            
            // Update auth state
            setUser(userData);

            // Clear hash and redirect to home
            window.history.replaceState(null, '', window.location.pathname);
            router.replace('/(tabs)/home');
            return;
          }
        }

        // No session_id, check existing session
        const token = await AsyncStorage.getItem('session_token');
        if (token) {
          const response = await api.get('/auth/me');
          setUser(response.data);
          router.replace('/(tabs)/home');
        } else {
          router.replace('/(auth)/login');
        }
      } catch (error) {
        console.error('Auth error:', error);
        router.replace('/(auth)/login');
      }
    };

    processAuth();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#2F80ED" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0f2027',
  },
});