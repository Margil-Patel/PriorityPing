import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Colors } from '../theme/colors';
import { waApi_, WAGroup } from '../services/api';
import { useUserStore } from '../store/userStore';
import GroupRow from '../components/GroupRow';
import { useNavigation } from '../navigation/navigationHelper';

export default function GroupSelectScreen() {
  const navigation = useNavigation();
  const { updateGroups, user } = useUserStore();
  
  const [groups, setGroups] = useState<WAGroup[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(user?.synced_groups || []));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await waApi_.listGroups();
      setGroups(res.data.groups);
    } catch (e) {
      console.error('Failed to fetch WA groups', e);
      Alert.alert('Error', 'Failed to fetch WhatsApp groups. Are you connected?');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleGroup = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ids = Array.from(selectedIds);
      await updateGroups(ids);
      // Tell WA service to only monitor these
      await waApi_.selectGroups(ids);
      
      navigation.replace('Main');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save groups');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.green} size="large" />
        <Text style={styles.loadingText}>Fetching your WhatsApp groups...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Select Groups</Text>
        <Text style={styles.subtitle}>Choose the WhatsApp groups you want PriorityPing to monitor for important updates.</Text>
      </View>

      <FlatList
        data={groups}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <GroupRow 
            group={item} 
            isSelected={selectedIds.has(item.id)} 
            onToggle={toggleGroup} 
          />
        )}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No WhatsApp groups found. Try refreshing.</Text>
        }
      />

      <View style={styles.footer}>
        <Text style={styles.selectionCount}>{selectedIds.size} groups selected</Text>
        <TouchableOpacity 
          style={[styles.btn, isSaving && styles.btnDisabled]} 
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color={Colors.bg} />
          ) : (
            <Text style={styles.btnText}>Continue to Dashboard</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.bg,
  },
  loadingText: {
    color: Colors.textMuted,
    marginTop: 16,
  },
  header: {
    padding: 24,
    paddingTop: 60,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    lineHeight: 20,
  },
  list: {
    paddingBottom: 100,
  },
  emptyText: {
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 40,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    padding: 20,
    paddingBottom: 30, // SafeArea roughly
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionCount: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  btn: {
    backgroundColor: Colors.green,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    color: Colors.bg,
    fontWeight: '700',
  },
});
