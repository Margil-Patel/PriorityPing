import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  RefreshControl, 
  TouchableOpacity, 
  useWindowDimensions, 
  Platform, 
  ScrollView, 
  TextInput, 
  Linking 
} from 'react-native';
import { Colors, CategoryColors, PriorityColors, PriorityDimColors } from '../theme/colors';
import { useMessageStore } from '../store/messageStore';
import { useUserStore } from '../store/userStore';
import MessageCard from '../components/MessageCard';
import SummaryBanner from '../components/SummaryBanner';
import FilterBar from '../components/FilterBar';
import { Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { useNavigation } from '../navigation/navigationHelper';
import { waApi_, WAGroup, MessageClassification } from '../services/api';
import { LinearGradient } from 'expo-linear-gradient';
import dayjs from 'dayjs';

const CATEGORY_ICONS: Record<string, string> = {
  assignment: '📚',
  exam: '📝',
  meeting: '🗓️',
  announcement: '📢',
  urgent: '⚠️',
  fees: '💳',
  placements: '💼',
  events: '🎉',
  other: '💬',
};

export default function DashboardScreen() {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 1024;

  const { user, userId } = useUserStore();
  const { 
    messages,
    fetchMessages, 
    fetchSummary, 
    generateSummary,
    silentFetch,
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

  // Dynamically computed counts based on active messages
  const importantCount = messages.filter((m) => m.priority === 'high' || m.priority === 'medium').length;
  const deadlinesCount = messages.filter((m) => m.deadline_detected).length;
  const eventsCount = messages.filter((m) => m.category === 'events' || m.category === 'placements').length;
  const urgentCount = messages.filter((m) => m.priority === 'high').length;
  const unreadCount = messages.filter((m) => m.priority !== 'low').length;

  // Poll for new messages every 10 seconds silently in the background
  useEffect(() => {
    if (!userId) return;
    const interval = setInterval(() => {
      silentFetch();
    }, 10000);
    return () => clearInterval(interval);
  }, [userId, silentFetch]);
  
  // Desktop specific states
  const [selectedMenu, setSelectedMenu] = useState<'dashboard' | 'important' | 'deadlines' | 'events' | 'urgent' | 'unread' | 'summaries'>('dashboard');
  const [selectedMessage, setSelectedMessage] = useState<MessageClassification | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const toggleGroupExpanded = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: prev[groupId] === false ? true : false,
    }));
  };

  // ── Browser History API integration ─────────────────────────────────────────
  // Navigate INTO a group: push a history entry so browser back works
  const navigateToGroup = (grp: WAGroup) => {
    setActiveGroup(grp);
    setSelectedMessage(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.history.pushState({ groupId: grp.id, groupName: grp.name }, '', `?group=${encodeURIComponent(grp.id)}`);
    }
  };

  // Navigate BACK to group list: let the browser history drive the state change
  const navigateBack = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history.state?.groupId) {
      window.history.back(); // triggers popstate → sets state
    } else {
      setActiveGroup(null);
      setSelectedMessage(null);
    }
  };

  // Listen to browser back/forward button
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handlePopState = (event: PopStateEvent) => {
      if (event.state?.groupId) {
        // Navigated forward into a group via browser forward button
        const grp = groups.find((g) => g.id === event.state.groupId);
        if (grp) {
          setActiveGroup(grp);
        } else {
          // Group not loaded yet — reconstruct minimal object from state
          setActiveGroup({ id: event.state.groupId, name: event.state.groupName || 'Group', participantCount: 0, description: '' });
        }
        setSelectedMessage(null);
      } else {
        // Navigated back to group list
        setActiveGroup(null);
        setSelectedMessage(null);
      }
    };

    // Restore group from URL on initial load / page refresh
    const params = new URLSearchParams(window.location.search);
    const groupIdFromUrl = params.get('group');
    if (groupIdFromUrl && !activeGroup) {
      const grp = groups.find((g) => g.id === groupIdFromUrl);
      if (grp) setActiveGroup(grp);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [groups]);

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

  // Periodic background polling (every 5 seconds) to fetch new classified messages
  useEffect(() => {
    if (!userId) return;
    const interval = setInterval(() => {
      silentFetch();
    }, 5000);
    return () => clearInterval(interval);
  }, [userId, silentFetch]);

  const handleGenerateSummary = () => {
    if (userId) {
      generateSummary(userId);
    }
  };

  // Set default selected message on desktop once messages load
  useEffect(() => {
    const list = filteredMessages();
    if (isDesktop && list.length > 0 && !selectedMessage) {
      setSelectedMessage(list[0]);
    }
  }, [messages, filter, isDesktop]);

  const syncedGroups = groups.filter((g) => user?.synced_groups?.includes(g.id));


  // Show ALL groups that have messages OR are explicitly synced (whichever is broader)
  const groupIdsWithMessages = Array.from(new Set(messages.map((m) => m.group_id)));
  const sidebarGroups: WAGroup[] = [
    ...groups.filter((g) => groupIdsWithMessages.includes(g.id) || user?.synced_groups?.includes(g.id)),
    ...groupIdsWithMessages
      .filter((gid) => !groups.find((g) => g.id === gid))
      .map((gid) => ({ id: gid, name: `Group (${gid.slice(-4)})`, participantCount: 0, description: "" })),
  ];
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

  const handleOpenWhatsApp = (groupId?: string) => {
    const waUrl = groupId 
      ? `https://web.whatsapp.com/accept?code=${groupId}` 
      : 'https://web.whatsapp.com';
    Linking.openURL(waUrl).catch((err) => console.error('Failed to open WhatsApp URL', err));
  };

  // ── DESKTOP DASHBOARD LAYOUT ──────────────────────────────────────────────
  if (isDesktop) {
    // Filter messages based on selected menu & search
    const desktopFilteredMessages = messages.filter((m) => {
      // Menu filters
      if (selectedMenu === 'deadlines' && !m.deadline_detected) return false;
      if (selectedMenu === 'urgent' && m.priority !== 'high') return false;
      if (selectedMenu === 'events' && m.category !== 'events' && m.category !== 'placements') return false;
      if (selectedMenu === 'unread' && m.priority === 'low') return false; // Simulated unread criteria
      if (selectedMenu === 'important' && m.priority !== 'high' && m.priority !== 'medium') return false;
      
      // Secondary filter bar selector
      if (filter !== 'all' && m.priority !== filter) return false;

      // Group specific filtering
      if (activeGroup && m.group_id !== activeGroup.id) return false;

      // Search query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          m.text.toLowerCase().includes(query) ||
          m.category.toLowerCase().includes(query) ||
          (m.summary && m.summary.toLowerCase().includes(query))
        );
      }
      return true;
    });

    const activeMsg = selectedMessage || desktopFilteredMessages[0] || null;

    // Sidebar navigation helper
    const renderSidebarItem = (
      id: typeof selectedMenu, 
      label: string, 
      icon: string, 
      badgeCount?: number
    ) => {
      const isActive = selectedMenu === id;
      return (
        <TouchableOpacity
          key={id}
          style={[styles.sidebarItem, isActive && styles.sidebarItemActive]}
          onPress={() => {
            setSelectedMenu(id);
            if (activeGroup) navigateBack();
            setSelectedMessage(null);
          }}
          activeOpacity={0.7}
        >
          {isActive && <View style={styles.activeIndicator} />}
          <Ionicons 
            name={icon as any} 
            size={18} 
            color={isActive ? Colors.green : Colors.textMuted} 
            style={styles.sidebarIcon}
          />
          <Text style={[styles.sidebarItemLabel, isActive && styles.sidebarItemLabelActive]}>
            {label}
          </Text>
          {badgeCount !== undefined && badgeCount > 0 && (
            <View style={[styles.sidebarBadge, id === 'urgent' ? styles.badgeUrgent : styles.badgeInfo]}>
              <Text style={styles.sidebarBadgeText}>{badgeCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      );
    };

    return (
      <View style={styles.desktopContainer}>
        {/* LEFT SIDEBAR */}
        <View style={styles.sidebar}>
          <View style={styles.sidebarBrand}>
            <View style={styles.brandIconWrapper}>
              <Ionicons name="chatbubble-ellipses" size={22} color={Colors.green} />
            </View>
            <Text style={styles.brandTitle}>Priority<Text style={{color: Colors.green}}>Ping</Text></Text>
          </View>

          <TouchableOpacity 
            style={styles.connectWaButton}
            onPress={() => handleOpenWhatsApp()}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#128c7e', '#25d366']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.connectWaGradient}
            >
              <Ionicons name="logo-whatsapp" size={18} color={Colors.white} style={{ marginRight: 8 }} />
              <Text style={styles.connectWaText}>Connect WhatsApp</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Manage Groups Button */}
          <TouchableOpacity
            style={styles.manageGroupsButton}
            onPress={() => navigation.navigate('GroupSelect')}
            activeOpacity={0.8}
          >
            <Ionicons name="people-outline" size={16} color={Colors.green} style={{ marginRight: 8 }} />
            <Text style={styles.manageGroupsText}>Manage Groups</Text>
            <View style={styles.manageGroupsPlusBadge}>
              <Ionicons name="add" size={14} color={Colors.green} />
            </View>
          </TouchableOpacity>

          <ScrollView style={styles.sidebarMenu} showsVerticalScrollIndicator={false}>
            <Text style={styles.sidebarSectionHeading}>MAIN</Text>
            {renderSidebarItem('dashboard', 'Dashboard', 'home-outline')}
            {renderSidebarItem('important', 'Important', 'alert-circle-outline', importantCount)}
            {renderSidebarItem('deadlines', 'Deadlines', 'calendar-outline', deadlinesCount)}
            {renderSidebarItem('events', 'Events', 'calendar-number-outline', eventsCount)}
            {renderSidebarItem('urgent', 'Urgent', 'flash-outline', urgentCount)}
            {renderSidebarItem('unread', 'Unread', 'mail-outline', unreadCount)}
            {renderSidebarItem('summaries', 'Summaries', 'reader-outline')}

            <View style={styles.sidebarDivider} />

            <View style={styles.sidebarGroupsHeader}>
              <Text style={styles.sidebarSectionHeading}>GROUPS</Text>
              <TouchableOpacity onPress={() => navigation.navigate('GroupSelect')}>
                <Ionicons name="add" size={16} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {sidebarGroups.slice(0, showAllGroups ? undefined : 5).map((g) => {
              const count = getAlertsCountForGroup(g.id);
              const isGroupActive = activeGroup?.id === g.id;
              return (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.sidebarGroupItem, isGroupActive && styles.sidebarGroupActive]}
                  onPress={() => {
                    navigateToGroup(g);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.groupDot, { backgroundColor: count > 0 ? Colors.high : Colors.textDim }]} />
                  <Text style={[styles.sidebarGroupLabel, isGroupActive && styles.sidebarGroupLabelActive]} numberOfLines={1}>
                    {g.name}
                  </Text>
                  {count > 0 && (
                    <View style={styles.groupBadge}>
                      <Text style={styles.groupBadgeText}>{count}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
            
            {sidebarGroups.length > 5 && (
              <TouchableOpacity 
                style={styles.moreGroupsToggle} 
                onPress={() => setShowAllGroups(!showAllGroups)}
              >
                <Text style={styles.moreGroupsText}>
                  {showAllGroups ? '... Less Groups' : '... More Groups'}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          {/* Sidebar Footer */}
          <View style={styles.sidebarFooter}>
            <TouchableOpacity style={styles.footerLink} onPress={() => navigation.navigate('Preferences')}>
              <Ionicons name="settings-outline" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
              <Text style={styles.footerLinkText}>Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.footerLink}>
              <Ionicons name="log-out-outline" size={18} color={Colors.textMuted} style={{ marginRight: 10 }} />
              <Text style={styles.footerLinkText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* MAIN PANEL CONTENT */}
        <View style={styles.mainConsole}>
          {/* HEADER TOP BAR */}
          <View style={styles.topHeader}>
            <View style={styles.searchWrapper}>
              <Ionicons name="search" size={18} color={Colors.textMuted} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search anything..."
                placeholderTextColor={Colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <Text style={styles.searchShortcut}>Ctrl + K</Text>
            </View>

            <View style={styles.topHeaderActions}>
              <View style={styles.headerDateContainer}>
                <Ionicons name="calendar-outline" size={16} color={Colors.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.headerDateText}>{dayjs().format('MMMM DD, YYYY')}</Text>
              </View>
              
              <TouchableOpacity style={styles.headerThemeToggle}>
                <Ionicons name="sunny-outline" size={18} color={Colors.textMuted} />
              </TouchableOpacity>

              <View style={styles.headerProfile}>
                <View style={styles.profileTextWrapper}>
                  <Text style={styles.profileName}>{user?.name || 'Aman Verma'}</Text>
                  <Text style={styles.profileRole}>Student</Text>
                </View>
                <View style={styles.profileAvatarWrapper}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarCircleText}>AV</Text>
                  </View>
                  <View style={styles.profileActiveDot} />
                </View>
              </View>
            </View>
          </View>

          {/* OVERVIEW PANEL AND SPLIT VIEWS */}
          <ScrollView style={styles.consoleScroll} showsVerticalScrollIndicator={false}>
            {selectedMenu === 'dashboard' && !activeGroup && (
              <>
                <Text style={styles.consoleSectionHeading}>Overview</Text>
                
                {/* 6 ANALYTICS METRICS CARDS */}
                <View style={styles.metricsGrid}>
                  <View style={[styles.metricCard, styles.cardUrgent]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(248,113,113,0.1)' }]}>
                        <Ionicons name="notifications-outline" size={20} color={Colors.high} />
                      </View>
                      <Text style={styles.metricValue}>{importantCount}</Text>
                    </View>
                    <Text style={styles.metricTitle}>Important Today</Text>
                  </View>

                  <View style={[styles.metricCard, styles.cardDeadlines]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(251,191,36,0.1)' }]}>
                        <Ionicons name="calendar-outline" size={20} color={Colors.medium} />
                      </View>
                      <Text style={styles.metricValue}>{deadlinesCount}</Text>
                    </View>
                    <Text style={styles.metricTitle}>Deadlines Today</Text>
                  </View>

                  <View style={[styles.metricCard, styles.cardEvents]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(167,139,250,0.1)' }]}>
                        <Ionicons name="calendar-number-outline" size={20} color={Colors.purple} />
                      </View>
                      <Text style={styles.metricValue}>{eventsCount}</Text>
                    </View>
                    <Text style={styles.metricTitle}>Events Today</Text>
                  </View>

                  <View style={[styles.metricCard, styles.cardUrgentToday]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(248,113,113,0.1)' }]}>
                        <Ionicons name="flash-outline" size={20} color={Colors.high} />
                      </View>
                      <Text style={styles.metricValue}>{urgentCount}</Text>
                    </View>
                    <Text style={styles.metricTitle}>Urgent Today</Text>
                  </View>

                  <View style={[styles.metricCard, styles.cardUnread]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(96,165,250,0.1)' }]}>
                        <Ionicons name="mail-outline" size={20} color={Colors.blue} />
                      </View>
                      <Text style={styles.metricValue}>{unreadCount}</Text>
                    </View>
                    <Text style={styles.metricTitle}>Unread Messages</Text>
                  </View>

                  <View style={[styles.metricCard, styles.cardAccuracy]}>
                    <View style={styles.metricHeader}>
                      <View style={[styles.metricIconBox, { backgroundColor: 'rgba(34,197,94,0.1)' }]}>
                        <Ionicons name="shield-checkmark-outline" size={20} color={Colors.green} />
                      </View>
                      <Text style={styles.metricValue}>98%</Text>
                    </View>
                    <Text style={styles.metricTitle}>Accuracy AI Score</Text>
                  </View>
                </View>
              </>
            )}

            {/* SPLIT VIEW: FEED + DETAILS */}
            <View style={styles.splitGrid}>
              
              {/* CENTER MESSAGE FEED */}
              <View style={styles.feedColumn}>

                {/* ── NO GROUP SELECTED: Group Directory ── */}
                {!activeGroup ? (
                  <>
                    <View style={styles.feedHeader}>
                      <View>
                        <Text style={styles.feedTitle}>Groups</Text>
                        <Text style={styles.feedSubtitle}>Tap a group to view its important messages</Text>
                      </View>
                    </View>

                    {(() => {
                      const allGroupIds = Array.from(new Set(messages.map((m) => m.group_id)));
                      if (allGroupIds.length === 0) {
                        return (
                          <View style={styles.desktopEmptyContainer}>
                            <Text style={styles.desktopEmptyIcon}>📡</Text>
                            <Text style={styles.desktopEmptyTitle}>No Messages Yet</Text>
                            <Text style={styles.desktopEmptyText}>Connect WhatsApp and select groups to monitor.</Text>
                          </View>
                        );
                      }
                      return (
                        <View style={styles.feedList}>
                          {allGroupIds.map((groupId) => {
                            const grp = groups.find((g) => g.id === groupId);
                            const grpMsgs = messages.filter((m) => m.group_id === groupId && (m.priority === 'high' || m.priority === 'medium'));
                            const grpName = grp ? grp.name : 'Unknown Group';
                            const initials = getGroupInitials(grpName);
                            const highCount = grpMsgs.filter((m) => m.priority === 'high').length;

                            return (
                              <TouchableOpacity
                                key={groupId}
                                style={styles.groupNavCard}
                                onPress={() => { navigateToGroup(grp || { id: groupId, name: grpName, participantCount: 0, description: '' }); }}
                                activeOpacity={0.75}
                              >
                                <View style={[styles.groupNavStrip, { backgroundColor: highCount > 0 ? '#ef4444' : '#22c55e' }]} />
                                <View style={styles.groupNavAvatar}>
                                  <Text style={styles.groupNavAvatarText}>{initials}</Text>
                                </View>
                                <View style={styles.groupNavInfo}>
                                  <Text style={styles.groupNavName} numberOfLines={1}>{grpName}</Text>
                                  <Text style={styles.groupNavSub}>
                                    {grpMsgs.length} priority {grpMsgs.length === 1 ? 'alert' : 'alerts'}
                                    {highCount > 0 ? ` • ${highCount} urgent` : ''}
                                  </Text>
                                </View>
                                <View style={styles.groupNavRight}>
                                  <View style={[styles.groupNavBadge, highCount > 0 && styles.groupNavBadgeUrgent]}>
                                    <Text style={styles.groupNavBadgeText}>{grpMsgs.length}</Text>
                                  </View>
                                  <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} style={{ marginLeft: 8 }} />
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      );
                    })()}
                  </>
                ) : (
                  /* ── GROUP SELECTED: Breadcrumb + Message List ── */
                  <>
                    <View style={styles.feedHeader}>
                      <View style={styles.feedHeaderLeft}>
                        <TouchableOpacity
                          style={styles.feedBackBtn}
                          onPress={() => navigateBack()}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="arrow-back" size={16} color={Colors.green} />
                        </TouchableOpacity>
                        <View>
                          <View style={styles.feedBreadcrumb}>
                            <TouchableOpacity onPress={() => navigateBack()}>
                              <Text style={styles.feedBreadcrumbRoot}>Groups</Text>
                            </TouchableOpacity>
                            <Ionicons name="chevron-forward" size={12} color={Colors.textMuted} style={{ marginHorizontal: 4 }} />
                            <Text style={styles.feedTitle}>{activeGroup.name}</Text>
                          </View>
                          <Text style={styles.feedSubtitle}>
                            {desktopFilteredMessages.length} important {desktopFilteredMessages.length === 1 ? 'message' : 'messages'} • Filtered by AI
                          </Text>
                        </View>
                      </View>

                      <View style={styles.pillsRow}>
                        {['all', 'unread', 'deadlines', 'urgent'].map((f) => {
                          const isPillActive = filter === f;
                          return (
                            <TouchableOpacity
                              key={f}
                              style={[styles.pillButton, isPillActive && styles.pillActive]}
                              onPress={() => setFilter(f as any)}
                            >
                              <Text style={[styles.pillText, isPillActive && styles.pillTextActive]}>
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                        <TouchableOpacity style={styles.feedSortButton}>
                          <Ionicons name="options-outline" size={16} color={Colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {desktopFilteredMessages.length === 0 ? (
                      <View style={styles.desktopEmptyContainer}>
                        <Text style={styles.desktopEmptyIcon}>🎉</Text>
                        <Text style={styles.desktopEmptyTitle}>All Clear!</Text>
                        <Text style={styles.desktopEmptyText}>No important messages in {activeGroup.name} for this filter.</Text>
                      </View>
                    ) : (
                      <View style={styles.feedList}>
                        {desktopFilteredMessages.map((m) => {
                          const isActive = activeMsg?.id === m.id;
                          const priorityColor = PriorityColors[m.priority] || Colors.textMuted;
                          const categoryColor = CategoryColors[m.category] || Colors.textMuted;
                          const timeStr = dayjs.unix(m.timestamp).format('hh:mm A');

                          return (
                            <TouchableOpacity
                              key={m.id}
                              style={[styles.desktopCard, isActive && styles.desktopCardActive]}
                              onPress={() => setSelectedMessage(m)}
                              activeOpacity={0.8}
                            >
                              <View style={[styles.cardLeftStrip, { backgroundColor: priorityColor }]} />
                              <View style={styles.desktopCardMain}>
                                <View style={styles.desktopCardHeader}>
                                  <View style={styles.desktopCardHeaderLeft}>
                                    <View style={[styles.categoryIconCircle, { backgroundColor: `${categoryColor}18` }]}>
                                      <Text style={styles.categoryIconCircleText}>{CATEGORY_ICONS[m.category] || '💬'}</Text>
                                    </View>
                                    <View style={[styles.desktopBadge, { backgroundColor: `${priorityColor}18`, borderColor: `${priorityColor}30` }]}>
                                      <Text style={[styles.desktopBadgeText, { color: priorityColor }]}>
                                        {m.priority.toUpperCase()}
                                      </Text>
                                    </View>
                                  </View>
                                  <View style={styles.desktopCardHeaderRight}>
                                    <Text style={styles.cardTimeText}>{timeStr}</Text>
                                    <View style={styles.cardActiveDot} />
                                  </View>
                                </View>

                                <Text style={styles.cardDescText} numberOfLines={2}>{m.text}</Text>

                                <View style={styles.cardFooterRow}>
                                  {m.deadline_detected ? (
                                    <View style={[styles.footerMetaBadge, { backgroundColor: 'rgba(248,113,113,0.08)' }]}>
                                      <Text style={styles.footerMetaBadgeTextGold}>
                                        Deadline • Due: {dayjs.unix(m.timestamp + 86400).format('MMM DD, hh:mm A')}
                                      </Text>
                                    </View>
                                  ) : (
                                    <View style={[styles.footerMetaBadge, { backgroundColor: 'rgba(255,255,255,0.03)' }]}>
                                      <Text style={styles.footerMetaBadgeText}>{m.category.toUpperCase()}</Text>
                                    </View>
                                  )}
                                  <View style={styles.cardFooterActions}>
                                    <TouchableOpacity
                                      style={styles.cardFooterActionBtn}
                                      onPress={() => handleOpenWhatsApp(m.group_id)}
                                    >
                                      <Ionicons name="logo-whatsapp" size={14} color={Colors.green} />
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.cardFooterActionBtn}>
                                      <Ionicons name="ellipsis-vertical" size={14} color={Colors.textMuted} />
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </>
                )}
              </View>

              {/* RIGHT DETAILS PANEL */}
              <View style={styles.detailsColumn}>
                <Text style={styles.detailsSectionHeading}>Message Details</Text>

                {activeMsg ? (
                  <View style={styles.detailsContentCard}>
                    <View style={styles.detailsCardHeader}>
                      <View style={[styles.desktopBadge, { backgroundColor: `${PriorityColors[activeMsg.priority]}20` }]}>
                        <Text style={[styles.desktopBadgeText, { color: PriorityColors[activeMsg.priority] }]}>
                          {activeMsg.priority.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.detailsTimeText}>
                        Today, {dayjs.unix(activeMsg.timestamp).format('hh:mm A')}
                      </Text>
                    </View>

                    <Text style={styles.detailsTitleText}>
                      {activeMsg.category.toUpperCase()} Notification
                    </Text>
                    <Text style={styles.detailsGroupText}>
                      {groups.find((g) => g.id === activeMsg.group_id)?.name || 'WhatsApp Group'}
                    </Text>

                    <Text style={styles.detailsBodyText}>{activeMsg.text}</Text>

                    {/* AI WHY IS THIS IMPORTANT BOX */}
                    <View style={styles.aiExplanationBox}>
                      <View style={styles.aiExplanationHeader}>
                        <Ionicons name="chatbubble-ellipses-outline" size={16} color={Colors.green} style={{ marginRight: 6 }} />
                        <Text style={styles.aiExplanationHeaderTitle}>Why is this important?</Text>
                      </View>
                      <Text style={styles.aiExplanationBody}>
                        {activeMsg.summary || 'This message contains structural action plans, placement notifications, or exam rescheduling guidelines that are time-critical for CSE departments.'}
                      </Text>
                    </View>

                    {/* METADATA GRID */}
                    <View style={styles.detailsMetaTable}>
                      <Text style={styles.metaTableHeading}>Extracted Info</Text>
                      
                      <View style={styles.metaTableRow}>
                        <Text style={styles.metaTableRowLabel}>Type</Text>
                        <Text style={styles.metaTableRowValue}>{activeMsg.deadline_detected ? 'Deadline' : 'Announcement'}</Text>
                      </View>

                      <View style={styles.metaTableRow}>
                        <Text style={styles.metaTableRowLabel}>Deadline</Text>
                        <Text style={styles.metaTableRowValue}>
                          {activeMsg.deadline_detected ? dayjs.unix(activeMsg.timestamp + 86400).format('MMM DD, YYYY hh:mm A') : 'None'}
                        </Text>
                      </View>

                      <View style={styles.metaTableRow}>
                        <Text style={styles.metaTableRowLabel}>Category</Text>
                        <Text style={styles.metaTableRowValue}>{activeMsg.category.toUpperCase()}</Text>
                      </View>

                      <View style={styles.metaTableRow}>
                        <Text style={styles.metaTableRowLabel}>Priority Score</Text>
                        <View style={styles.scoreCell}>
                          <Text style={styles.scoreCellValue}>{activeMsg.urgency_score * 10} / 10</Text>
                          <View style={styles.scoreBarContainer}>
                            <View style={[styles.scoreBar, { width: `${activeMsg.urgency_score * 100}%`, backgroundColor: PriorityColors[activeMsg.priority] }]} />
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* CTAs */}
                    <TouchableOpacity 
                      style={styles.detailsOpenWaBtn}
                      onPress={() => handleOpenWhatsApp(activeMsg.group_id)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="logo-whatsapp" size={18} color={Colors.white} style={{ marginRight: 8 }} />
                      <Text style={styles.detailsOpenWaBtnText}>Open in WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.detailsMarkReadBtn}>
                      <Ionicons name="checkmark-circle-outline" size={16} color={Colors.textMuted} style={{ marginRight: 6 }} />
                      <Text style={styles.detailsMarkReadBtnText}>Mark as Read</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.detailsPlaceholderCard}>
                    <Text style={styles.detailsPlaceholderIcon}>👉</Text>
                    <Text style={styles.detailsPlaceholderTitle}>Select a Message</Text>
                    <Text style={styles.detailsPlaceholderText}>Click any message card in the feed to explore its AI categorization, explanation summaries, and quick actions.</Text>
                  </View>
                )}

                {/* BOTTOM DAILY AI SUMMARY PANEL */}
                <View style={styles.desktopSummaryPanel}>
                  <View style={styles.summaryPanelHeader}>
                    <Text style={styles.summaryPanelTitle}>AI Summary</Text>
                    <TouchableOpacity onPress={handleGenerateSummary}>
                      <Text style={styles.summaryPanelLink}>View all →</Text>
                    </TouchableOpacity>
                  </View>

                  <LinearGradient
                    colors={['rgba(34,197,94,0.06)', 'rgba(8,11,18,0.2)']}
                    style={styles.summaryPanelCard}
                  >
                    <View style={styles.summaryPanelSparkIconWrapper}>
                      <Ionicons name="sparkles" size={16} color={Colors.green} />
                    </View>
                    <Text style={styles.summaryPanelText}>
                      {summary?.items?.join(' • ') || 'You have 12 important updates today. 5 are deadlines, 3 are events, and 2 are urgent. Stay on top of your tasks!'}
                    </Text>
                  </LinearGradient>
                </View>
              </View>

            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  // ── RENDER DRILL-DOWN DETAIL VIEW (MOBILE) ──────────────────────────────────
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
              <FilterBar currentFilter={filter as any} onFilterChange={setFilter as any} />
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

  // ── RENDER MAIN DASHBOARD SCREEN (MOBILE GROUP LIST) ────────────────────────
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
  // MOBILE STYLES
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

  // ── DESKTOP STYLES (WIDTH >= 1024) ─────────────────────────────────────────
  desktopContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#07090e',
  },
  
  // SIDEBAR
  sidebar: {
    width: 260,
    backgroundColor: '#0a0d14',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 24,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  sidebarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  brandIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(34,197,94,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    letterSpacing: 0.5,
  },
  connectWaButton: {
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 20,
  },
  connectWaGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 16,
  },
  connectWaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 13,
  },
  sidebarMenu: {
    flex: 1,
  },
  sidebarSectionHeading: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 1.5,
    marginBottom: 10,
    marginTop: 15,
    paddingHorizontal: 8,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
    position: 'relative',
  },
  sidebarItemActive: {
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    width: 3,
    height: 16,
    backgroundColor: Colors.green,
    borderRadius: 2,
  },
  sidebarIcon: {
    marginRight: 12,
  },
  sidebarItemLabel: {
    fontSize: 13,
    color: Colors.textMuted,
    fontWeight: '500',
    flex: 1,
  },
  sidebarItemLabelActive: {
    color: Colors.white,
    fontWeight: '600',
  },
  sidebarBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeUrgent: {
    backgroundColor: 'rgba(248,113,113,0.15)',
  },
  badgeInfo: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  sidebarBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.white,
  },
  sidebarDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginVertical: 15,
  },
  sidebarGroupsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingRight: 8,
  },
  sidebarGroupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 2,
  },
  sidebarGroupActive: {
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  groupDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 10,
  },
  sidebarGroupLabel: {
    fontSize: 13,
    color: Colors.textMuted,
    flex: 1,
  },
  sidebarGroupLabelActive: {
    color: Colors.white,
    fontWeight: '600',
  },
  groupBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  groupBadgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  moreGroupsToggle: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  moreGroupsText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  sidebarFooter: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
    paddingTop: 16,
    gap: 12,
  },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  footerLinkText: {
    fontSize: 13,
    color: Colors.textMuted,
    fontWeight: '500',
  },

  // MAIN CONSOLE
  mainConsole: {
    flex: 1,
    backgroundColor: '#07090e',
  },
  topHeader: {
    height: 70,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#07090e',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16,20,30,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    width: 320,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  searchInput: {
    flex: 1,
    color: Colors.white,
    fontSize: 13,
    outlineStyle: 'none',
  } as any,
  searchShortcut: {
    fontSize: 10,
    color: Colors.textMuted,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: '600',
  },
  topHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  headerDateText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  headerThemeToggle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  headerProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  profileTextWrapper: {
    alignItems: 'flex-end',
  },
  profileName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.white,
  },
  profileRole: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 2,
  },
  profileAvatarWrapper: {
    position: 'relative',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.green,
  },
  avatarCircleText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  profileActiveDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: Colors.green,
    borderWidth: 1.5,
    borderColor: '#07090e',
  },
  consoleScroll: {
    flex: 1,
    padding: 24,
  },
  consoleSectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
    flexWrap: 'wrap',
  },
  metricCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: 'rgba(16,20,30,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    padding: 16,
    justifyContent: 'space-between',
    minHeight: 100,
  },
  cardUrgent: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.high,
  },
  cardDeadlines: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.medium,
  },
  cardEvents: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.purple,
  },
  cardUrgentToday: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.high,
  },
  cardUnread: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.blue,
  },
  cardAccuracy: {
    borderLeftWidth: 3,
    borderLeftColor: Colors.green,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.white,
  },
  metricTitle: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  splitGrid: {
    flexDirection: 'row',
    gap: 24,
    paddingBottom: 40,
  },
  feedColumn: {
    flex: 1.2,
  },
  detailsColumn: {
    flex: 0.8,
    minWidth: 300,
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  feedTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  feedSubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 4,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 10,
    padding: 3.5,
    gap: 4,
  },
  pillButton: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 7,
  },
  pillActive: {
    backgroundColor: Colors.green,
  },
  pillText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  pillTextActive: {
    color: Colors.bg,
    fontWeight: '700',
  },
  feedSortButton: {
    width: 26,
    height: 26,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  feedList: {
    gap: 12,
  },
  desktopCard: {
    backgroundColor: 'rgba(16,22,35,0.45)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    position: 'relative',
    overflow: 'hidden',
  },
  desktopCardActive: {
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  cardLeftStrip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3.5,
  },
  desktopCardMain: {
    padding: 16,
    paddingLeft: 20,
  },
  desktopCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  desktopCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  categoryIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryIconCircleText: {
    fontSize: 12,
  },
  desktopBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  desktopBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  cardGroupLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
    flex: 1,
  },
  desktopCardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTimeText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  cardActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.green,
  },
  cardDescText: {
    color: Colors.text,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerMetaBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  footerMetaBadgeText: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  footerMetaBadgeTextGold: {
    fontSize: 10,
    color: Colors.high,
    fontWeight: '600',
  },
  cardFooterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardFooterActionBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewAllImportantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  viewAllImportantBtnText: {
    color: Colors.green,
    fontSize: 13,
    fontWeight: '600',
  },
  
  // DETAILS PANEL
  detailsSectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 16,
  },
  detailsContentCard: {
    backgroundColor: 'rgba(16,22,35,0.45)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    padding: 24,
  },
  detailsCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailsTimeText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  detailsTitleText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 4,
  },
  detailsGroupText: {
    fontSize: 13,
    color: Colors.green,
    fontWeight: '600',
    marginBottom: 20,
  },
  detailsBodyText: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 22,
    marginBottom: 24,
  },
  aiExplanationBox: {
    backgroundColor: 'rgba(34,197,94,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.15)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  aiExplanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  aiExplanationHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.green,
  },
  aiExplanationBody: {
    fontSize: 12,
    color: Colors.text,
    lineHeight: 18,
  },
  detailsMetaTable: {
    marginBottom: 24,
  },
  metaTableHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  metaTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  metaTableRowLabel: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  metaTableRowValue: {
    fontSize: 13,
    color: Colors.white,
    fontWeight: '500',
  },
  scoreCell: {
    alignItems: 'flex-end',
    gap: 6,
  },
  scoreCellValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.green,
  },
  scoreBarContainer: {
    width: 100,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  scoreBar: {
    height: '100%',
  },
  detailsOpenWaBtn: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  detailsOpenWaBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  detailsMarkReadBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  detailsMarkReadBtnText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  detailsPlaceholderCard: {
    backgroundColor: 'rgba(16,22,35,0.25)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 300,
  },
  detailsPlaceholderIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  detailsPlaceholderTitle: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  detailsPlaceholderText: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  desktopSummaryPanel: {
    marginTop: 24,
  },
  summaryPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryPanelTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  summaryPanelLink: {
    fontSize: 12,
    color: Colors.green,
  },
  summaryPanelCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.12)',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryPanelSparkIconWrapper: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(34,197,94,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  summaryPanelText: {
    color: Colors.text,
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  desktopEmptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
    backgroundColor: 'rgba(16,22,35,0.15)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  desktopEmptyIcon: {
    fontSize: 36,
    marginBottom: 12,
  },
  desktopEmptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
    marginBottom: 6,
  },
  desktopEmptyText: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  groupAccordionContainer: {
    marginBottom: 16,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(10,13,20,0.5)',
  },
  groupAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: 'rgba(16,22,35,0.7)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  groupAccordionHeaderCollapsed: {
    borderBottomWidth: 0,
  },
  groupAccordionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  groupAccordionAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(34,197,94,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
  },
  groupAccordionAvatarText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.green,
  },
  groupAccordionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  groupAccordionSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  groupAccordionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  groupAccordionBadge: {
    backgroundColor: 'rgba(34,197,94,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
  },
  groupAccordionBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.green,
  },
  groupAccordionContent: {
    padding: 12,
    gap: 10,
    backgroundColor: 'rgba(7,9,14,0.4)',
  },
  feedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  feedBackBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(34,197,94,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedBreadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feedBreadcrumbRoot: {
    fontSize: 14,
    color: Colors.green,
    fontWeight: '500',
  },
  groupNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16,22,35,0.45)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  groupNavStrip: {
    width: 4,
    alignSelf: 'stretch',
  },
  groupNavAvatar: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: 'rgba(34,197,94,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.2)',
    marginHorizontal: 14,
    marginVertical: 14,
  },
  groupNavAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.green,
    letterSpacing: 0.5,
  },
  groupNavInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  groupNavName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 4,
  },
  groupNavSub: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  groupNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
  },
  groupNavBadge: {
    backgroundColor: 'rgba(34,197,94,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
    minWidth: 28,
    alignItems: 'center',
  },
  groupNavBadgeUrgent: {
    backgroundColor: 'rgba(239,68,68,0.15)',
    borderColor: 'rgba(239,68,68,0.3)',
  },
  groupNavBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.green,
  },
  manageGroupsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.25)',
    backgroundColor: 'rgba(34,197,94,0.06)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  manageGroupsText: {
    flex: 1,
    color: Colors.green,
    fontWeight: '600',
    fontSize: 13,
  },
  manageGroupsPlusBadge: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

