import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Colors } from '../theme/colors';
import { useUserStore } from '../store/userStore';
import { storage } from '../services/api';
import { useNavigation } from '../navigation/navigationHelper';

export default function SplashScreen() {
  const navigation = useNavigation();
  const { setUserId, loadUser } = useUserStore();

  useEffect(() => {
    async function checkAuth() {
      try {
        const userId = await storage.getUserId();
        if (userId) {
          setUserId(userId);
          await loadUser(userId);
          
          // Check if user was successfully loaded from the database
          const loadedUser = useUserStore.getState().user;
          if (loadedUser) {
            navigation.replace('Main');
          } else {
            console.warn('Session found but user does not exist in backend database. Logging out...');
            useUserStore.getState().logout();
            navigation.replace('Auth');
          }
        } else {
          navigation.replace('Auth');
        }
      } catch (e) {
        console.error('Auth check error:', e);
        useUserStore.getState().logout();
        navigation.replace('Auth');
      }
    }

    // Artificial delay for splash screen aesthetics
    setTimeout(checkAuth, 1500);
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>Priority<Text style={styles.logoHighlight}>Ping</Text></Text>
      <Text style={styles.tagline}>Intelligent WhatsApp Filter</Text>
      <ActivityIndicator color={Colors.green} size="large" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: -1,
  },
  logoHighlight: {
    color: Colors.green,
  },
  tagline: {
    color: Colors.textMuted,
    fontSize: 14,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  loader: {
    marginTop: 40,
  },
});
