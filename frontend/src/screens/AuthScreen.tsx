import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Colors } from '../theme/colors';
import { useUserStore } from '../store/userStore';
import { waApi_ } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/notifications';
import QRCode from 'react-native-qrcode-svg';
import { useNavigation } from '../navigation/navigationHelper';
import { Ionicons } from '@expo/vector-icons';

export default function AuthScreen() {
  const navigation = useNavigation();
  const { register, isLoading: isRegistering } = useUserStore();
  
  const [step, setStep] = useState<1 | 2>(1); // 1: Register, 2: WA QR
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [waStatus, setWaStatus] = useState<string>('disconnected');
  const [isPolling, setIsPolling] = useState(false);

  // ── Step 1: Register ────────────────────────────────────────────────────────
  const handleRegister = async () => {
    if (!phone || phone.length < 10) {
      if (Platform.OS === 'web') {
        alert('Invalid Phone: Please enter a valid phone number with country code (e.g. +1234567890)');
      } else {
        Alert.alert('Invalid Phone', 'Please enter a valid phone number with country code (e.g. +1234567890)');
      }
      return;
    }

    try {
      console.log('[Auth] Registering user with phone:', phone, 'name:', name);
      // 1. Get push token
      const token = await registerForPushNotificationsAsync();
      
      // 2. Register user in backend
      const user = await register(phone, name || undefined);
      console.log('[Auth] User registered successfully:', user);
      
      // 3. Initiate WA connection
      console.log('[Auth] Initiating WhatsApp connection...');
      await waApi_.connect();
      
      // Move to QR step
      setStep(2);
      startPollingQR();
    } catch (e: any) {
      console.error('[Auth] Registration error details:', e);
      const detail = e.response?.data?.detail || e.message || 'Failed to register';
      if (Platform.OS === 'web') {
        alert(`Registration Error: ${detail}`);
      } else {
        Alert.alert('Registration Error', detail);
      }
    }
  };

  // ── Step 2: Poll for WA QR ──────────────────────────────────────────────────
  const startPollingQR = () => {
    setIsPolling(true);
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isPolling && step === 2) {
      interval = setInterval(async () => {
        try {
          const res = await waApi_.getQR();
          setWaStatus(res.data.status);

          if (res.data.status === 'connected') {
            setIsPolling(false);
            clearInterval(interval);
            
            // Wait a sec for Baileys to settle, then go to group select
            setTimeout(() => {
              navigation.replace('Main');
            }, 1000);
          } else if (res.data.qr) {
            setQrCode(res.data.qr);
          }
        } catch (e) {
          console.log('Polling WA status...');
        }
      }, 3000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPolling, step]);


  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.logo}>Priority<Text style={styles.logoHighlight}>Ping</Text></Text>
          <Text style={styles.tagline}>Smart WhatsApp Filtering</Text>
        </View>

        {step === 1 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Create Account</Text>
            <Text style={styles.cardDesc}>Enter your details to receive push notifications for important updates.</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Phone Number (with country code)</Text>
              <TextInput
                style={styles.input}
                placeholder="+1234567890"
                placeholderTextColor={Colors.textMuted}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Name (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="John Doe"
                placeholderTextColor={Colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            <TouchableOpacity 
              style={[styles.btn, (!phone || isRegistering) && styles.btnDisabled]} 
              onPress={handleRegister}
              disabled={!phone || isRegistering}
            >
              {isRegistering ? (
                <ActivityIndicator color={Colors.bg} />
              ) : (
                <Text style={styles.btnText}>Continue</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Connect WhatsApp</Text>
            <Text style={styles.cardDesc}>
              Open WhatsApp on your phone {"\n"}
              Menu &gt; Linked Devices &gt; Link a Device
            </Text>

            <View style={styles.qrContainer}>
              {waStatus === 'connected' ? (
                <View style={styles.successBox}>
                  <Ionicons name="checkmark-circle" size={60} color={Colors.green} />
                  <Text style={styles.successText}>Connected Successfully!</Text>
                </View>
              ) : qrCode ? (
                <View style={styles.qrWrapper}>
                  <QRCode value={qrCode} size={200} backgroundColor="#fff" color="#000" />
                </View>
              ) : (
                <View style={styles.loadingBox}>
                  <ActivityIndicator color={Colors.green} size="large" />
                  <Text style={styles.loadingText}>Generating QR Code...</Text>
                  <Text style={styles.subLoadingText}>Status: {waStatus}</Text>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    fontSize: 32,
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
    marginTop: 4,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 14,
    color: Colors.textMuted,
    lineHeight: 20,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 8,
    fontWeight: '600',
  },
  input: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border2,
    borderRadius: 8,
    padding: 14,
    color: Colors.text,
    fontSize: 16,
  },
  btn: {
    backgroundColor: Colors.green,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    color: Colors.bg,
    fontSize: 16,
    fontWeight: '700',
  },
  qrContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 250,
    backgroundColor: Colors.surface2,
    borderRadius: 12,
    padding: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  loadingBox: {
    alignItems: 'center',
  },
  loadingText: {
    color: Colors.text,
    marginTop: 16,
    fontWeight: '500',
  },
  subLoadingText: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 8,
  },
  successBox: {
    alignItems: 'center',
  },
  successText: {
    color: Colors.green,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
});
