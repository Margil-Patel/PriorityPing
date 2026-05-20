import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Colors } from '../theme/colors';
import { DailySummary } from '../services/api';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

interface Props {
  summary: DailySummary | null;
  isLoading: boolean;
  onGenerate: () => void;
}

export default function SummaryBanner({ summary, isLoading, onGenerate }: Props) {
  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={Colors.green} size="small" />
        <Text style={styles.loadingText}>Generating AI digest...</Text>
      </View>
    );
  }

  if (!summary || summary.items.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyHeader}>
          <Text style={styles.title}>🤖 Daily Digest</Text>
          <TouchableOpacity style={styles.btn} onPress={onGenerate}>
            <Text style={styles.btnText}>Generate Now</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.emptyText}>No summary available for today yet.</Text>
      </View>
    );
  }

  const generatedTime = dayjs(summary.generated_at).format('h:mm A');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🤖 Daily Digest</Text>
        <Text style={styles.timeText}>Generated {generatedTime}</Text>
      </View>

      <View style={styles.bullets}>
        {summary.items.map((item, idx) => (
          <View key={idx} style={styles.bulletRow}>
            <Text style={styles.bulletPoint}>•</Text>
            <Text style={styles.bulletText}>{item}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.green,
    letterSpacing: 0.5,
  },
  timeText: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  bullets: {
    gap: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletPoint: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  bulletText: {
    color: Colors.text,
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  loadingText: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
  btn: {
    backgroundColor: Colors.surface3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border2,
  },
  btnText: {
    color: Colors.text,
    fontSize: 10,
    fontWeight: '600',
  },
});
