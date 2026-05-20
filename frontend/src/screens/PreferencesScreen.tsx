import React, { useState } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Colors } from '../theme/colors';
import { useUserStore } from '../store/userStore';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '../navigation/navigationHelper';

const PREF_LABELS: Record<string, { label: string, desc: string, icon: string }> = {
  assignments: { label: 'Assignments', desc: 'Deadlines, submissions, homework', icon: '📚' },
  exams: { label: 'Exams & Quizzes', desc: 'Schedules, hall tickets, vivas', icon: '📝' },
  meetings: { label: 'Meetings', desc: 'Seminars, webinars, mandatory sessions', icon: '🗓️' },
  announcements: { label: 'Announcements', desc: 'Circulars, general updates', icon: '📢' },
  urgent: { label: 'Urgent Alerts', desc: 'Cancellations, emergencies', icon: '⚠️' },
  fees: { label: 'Fees & Payments', desc: 'Deadlines, challans', icon: '💳' },
  placements: { label: 'Placements', desc: 'Drives, interviews, HR updates', icon: '💼' },
  events: { label: 'Events', desc: 'Fests, cultural, clubs', icon: '🎉' },
};

export default function PreferencesScreen() {
  const navigation = useNavigation();
  const { user, updatePreferences, logout } = useUserStore();
  const [prefs, setPrefs] = useState<Record<string, boolean>>(user?.preferences || {});

  const togglePref = async (key: string, value: boolean) => {
    const newPrefs = { ...prefs, [key]: value };
    setPrefs(newPrefs);
    try {
      await updatePreferences(newPrefs);
    } catch (e) {
      // Revert on fail
      setPrefs(prefs);
      Alert.alert('Error', 'Failed to save preferences');
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout? You will stop receiving push notifications.', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Logout', 
        style: 'destructive',
        onPress: () => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
        }
      }
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Preferences</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.sectionTitle}>What do you want to see?</Text>
        <Text style={styles.sectionDesc}>Turn off categories you don't care about. AI will automatically filter them out.</Text>

        <View style={styles.card}>
          {Object.entries(PREF_LABELS).map(([key, info], index, arr) => (
            <View key={key} style={[styles.row, index === arr.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={styles.icon}>{info.icon}</Text>
              <View style={styles.info}>
                <Text style={styles.label}>{info.label}</Text>
                <Text style={styles.desc}>{info.desc}</Text>
              </View>
              <Switch
                value={prefs[key] ?? true}
                onValueChange={(val) => togglePref(key, val)}
                trackColor={{ false: Colors.surface3, true: Colors.green }}
                thumbColor={Colors.white}
              />
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.groupBtn} onPress={() => navigation.navigate('GroupSelect')}>
          <View style={styles.groupBtnContent}>
            <Ionicons name="chatbubbles-outline" size={20} color={Colors.text} />
            <Text style={styles.groupBtnText}>Manage Synced Groups</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    padding: 24,
    paddingTop: 60,
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    padding: 8,
    marginLeft: -8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 6,
  },
  sectionDesc: {
    fontSize: 13,
    color: Colors.textMuted,
    marginBottom: 20,
    lineHeight: 18,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  icon: {
    fontSize: 20,
    marginRight: 16,
  },
  info: {
    flex: 1,
    marginRight: 16,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  desc: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  groupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 32,
  },
  groupBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  groupBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  logoutBtn: {
    padding: 16,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.coralDim,
    backgroundColor: `${Colors.coral}10`,
  },
  logoutText: {
    color: Colors.coral,
    fontSize: 15,
    fontWeight: '600',
  },
});
