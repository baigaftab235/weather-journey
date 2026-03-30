import React, { useEffect } from 'react';
import { Stack, useRouter, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useAuthStore } from '../src/store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/utils/api';

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { setUser, setLoading } = useAuthStore();

  useEffect(() => {
    // CRITICAL: Skip auth check if on OAuth callback
    if (typeof window !== 'undefined' && window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }

    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('session_token');
        if (token) {
          const response = await api.get('/auth/me');
          setUser(response.data);
          
          // Redirect to home if on login page
          if (pathname === '/' || pathname.startsWith('/(auth)')) {
            router.replace('/(tabs)/home');
          }
        } else {
          if (!pathname.startsWith('/(auth)') && pathname !== '/auth-callback') {
            router.replace('/(auth)/login');
          }
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        if (!pathname.startsWith('/(auth)') && pathname !== '/auth-callback') {
          router.replace('/(auth)/login');
        }
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [pathname]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="auth-callback" />
      </Stack>
    </>
  );
}