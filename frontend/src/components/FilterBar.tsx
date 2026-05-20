import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Colors } from '../theme/colors';

type FilterType = 'all' | 'high' | 'medium' | 'low';

interface Props {
  currentFilter: FilterType;
  onFilterChange: (filter: FilterType) => void;
}

export default function FilterBar({ currentFilter, onFilterChange }: Props) {
  const tabs: { key: FilterType; label: string; color: string }[] = [
    { key: 'all', label: 'All Important', color: Colors.text },
    { key: 'high', label: 'High Priority', color: Colors.high },
    { key: 'medium', label: 'Medium', color: Colors.medium },
    { key: 'low', label: 'Low', color: Colors.low },
  ];

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {tabs.map((tab) => {
          const isActive = currentFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tab,
                isActive && { backgroundColor: `${tab.color}18`, borderColor: `${tab.color}40` }
              ]}
              onPress={() => onFilterChange(tab.key)}
            >
              <Text style={[styles.tabText, isActive && { color: tab.color }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  tabText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
});
