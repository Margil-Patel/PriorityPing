import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, TouchableOpacity } from 'react-native';
import { Colors } from '../theme/colors';
import { useMessageStore } from '../store/messageStore';
import { useUserStore } from '../store/userStore';
import MessageCard from '../components/MessageCard';
import SummaryBanner from '../components/SummaryBanner';
import FilterBar from '../components/FilterBar';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '../navigation/navigationHelper';
import { waApi_, WAGroup } from '../services/api';
import { LinearGradient } from 'expo-linear-gradient';

export default function DashboardScreen() {
  const navigation = useNavigation();
  const { user, userId } = useUserStore();
  const { 
    messages,
    fetchMessages, 
    fetchSummary, 
    filteredMessages, 
    filter, 
    setFilter, 
    isRefreshing, 
    refresh,
    summary,
    isLoading 
  } = useMessageStore();

  const [groups, setGroups] = useState<WAGroup[]>([]);
  const [isLoadingGroups, setIsLoadingGroups] = useState(true);
  const [activeGroup, setActiveGroup] = useState<WAGroup | null>(null);

  const fetchWAGroups = async () => {
    try {
      const res = await waApi_.listGroups();
      setGroups(res.data.groups);
    } catch (e) {
      console.warn('Failed to fetch WhatsApp groups:', e);
    } finally {
      setIsLoadingGroups(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchMessages();
      fetchSummary(userId);
      fetchWAGroups();
    }
  }, [userId]);

  const handleGenerateSummary = () => {
    if (userId) {
      fetchSummary(userId);
    }
  };

  // Synced groups are groups fetched from WA service that exist in the user's synced_groups list
  const syncedGroups = groups.filter((g) => user?.synced_groups?.includes(g.id));

  const getAlertsCountForGroup = (groupId: string) => {
    return messages.filter(
      (m) => m.group_id === groupId && (m.priority === 'high' || m.priority === 'medium')
    ).length;
  };

  const getGroupInitials = (name: string) => {
    if (!name) return 'WA';
    return name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  };

  const handleRefreshAll = async () => {
    await Promise.all([refresh(), fetchWAGroups()]);
  };

  // ── Render Drill-down Detail View ──────────────────────────────────────────
  if (activeGroup) {
    const groupMsgs = filteredMessages().filter((m) => m.group_id === activeGroup.id);
    const activeGroupAlerts = getAlertsCountForGroup(activeGroup.id);

    return (
      <View style={styles.container}>
        {/* Detail Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity 
              style={styles.backBtn}
              onPress={() => setActiveGroup(null)}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.white} />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.title} numberOfLines={1}>{activeGroup.name}</Text>
              <View style={styles.statusRow}>
                <View style={styles.activeDot} />
                <Text style={styles.statusText}>
                  {activeGroupAlerts} Priority Alerts
                </Text>
              </View>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.settingsBtn}
            onPress={() => navigation.navigate('Preferences')}
          >
            <Ionicons name="settings-outline" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={groupMsgs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl 
              refreshing={isRefreshing} 
              onRefresh={refresh}
              tintColor={Colors.green}
            />
          }
          ListHeaderComponent={
            <>
              {summary && (
                <SummaryBanner 
                  summary={summary} 
                  isLoading={isLoading && !isRefreshing && !summary} 
                  onGenerate={handleGenerateSummary} 
                />
              )}
              <FilterBar currentFilter={filter} onFilterChange={setFilter} />
            </>
          }
          renderItem={({ item }) => <MessageCard item={item} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>🎉</Text>
              <Text style={styles.emptyTitle}>Clear & Caught Up!</Text>
              <Text style={styles.emptyText}>No matching important messages in this group.</Text>
            </View>
          }
        />
      </View>
    );
  }

  // ── Render Main Dashboard Screen (Group List) ──────────────────────────────
  return (
    <View style={styles.container}>
      {/* Main Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name || 'User'}</Text>
          <Text style={styles.title}>Priority Ping</Text>
        </View>
        <TouchableOpacity 
          style={styles.settingsBtn}
          onPress={() => navigation.navigate('Preferences')}
        >
          <Ionicons name="settings-outline" size={24} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={syncedGroups}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.gridList}
        refreshControl={
          <RefreshControl 
            refreshing={isRefreshing || isLoadingGroups} 
            onRefresh={handleRefreshAll}
            tintColor={Colors.green}
          />
        }
        ListHeaderComponent={
          <View style={styles.introHeader}>
            <Text style={styles.sectionHeading}>Monitored Group Feeds</Text>
            <Text style={styles.sectionSubheading}>Select a WhatsApp group to browse categorized priorities, exams, and assignments.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const alertCount = getAlertsCountForGroup(item.id);
          const initials = getGroupInitials(item.name);
          return (
            <TouchableOpacity 
              style={styles.cardWrapper}
              onPress={() => setActiveGroup(item)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[Colors.surface, Colors.surface2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardGradient}
              >
                {/* Left side Avatar */}
                <LinearGradient
                  colors={alertCount > 0 ? [Colors.high, Colors.medium] : [Colors.surface3, Colors.textDim]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.avatarGradient, alertCount > 0 && styles.avatarGradientActive]}
                >
                  <Text style={[styles.avatarText, alertCount > 0 && styles.avatarTextActive]}>{initials}</Text>
                </LinearGradient>

                {/* Group Details */}
                <View style={styles.cardDetails}>
                  <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.cardDesc} numberOfLines={1}>
                    {item.description || 'Priority message monitoring is active'}
                  </Text>
                </View>

                {/* Right side Badge / Arrow */}
                <View style={styles.cardRight}>
                  {alertCount > 0 ? (
                    <View style={styles.alertBadge}>
                      <Text style={styles.alertBadgeText}>{alertCount}</Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color={Colors.textDim} />
                  )}
                </View>
              </LinearGradient>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📡</Text>
            <Text style={styles.emptyTitle}>No Monitored Groups</Text>
            <Text style={styles.emptyText}>Tap the floating action button below to select the groups you want to consider.</Text>
          </View>
        }
      />

      {/* Floating Action Button (FAB) at Bottom Right */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('GroupSelect')}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={[Colors.green, Colors.teal]}
          style={styles.fabGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Ionicons name="chatbubbles-outline" size={24} color={Colors.bg} />
        </LinearGradient>
      </TouchableOpacity>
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
    backgroundColor: Colors.bg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 16,
  },
  backBtn: {
    padding: 8,
    backgroundColor: Colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerTitleContainer: {
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.green,
  },
  statusText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  greeting: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.white,
  },
  settingsBtn: {
    padding: 8,
    backgroundColor: Colors.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  list: {
    padding: 16,
    paddingBottom: 40,
  },
  gridList: {
    padding: 16,
    paddingBottom: 100,
  },
  introHeader: {
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 6,
  },
  sectionSubheading: {
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 18,
  },
  cardWrapper: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  avatarGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarGradientActive: {
    shadowColor: Colors.high,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  avatarTextActive: {
    color: Colors.bg,
  },
  cardDetails: {
    flex: 1,
    marginLeft: 16,
    marginRight: 12,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  cardRight: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBadge: {
    backgroundColor: Colors.high,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    shadowColor: Colors.high,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
  },
  alertBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.bg,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.white,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    shadowColor: Colors.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  fabGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
