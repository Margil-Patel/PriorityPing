import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, CategoryColors, PriorityColors, PriorityDimColors } from '../theme/colors';
import { MessageClassification } from '../services/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

interface Props {
  item: MessageClassification;
  onPress?: () => void;
}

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

export default function MessageCard({ item, onPress }: Props) {
  const priorityColor = PriorityColors[item.priority] || Colors.textMuted;
  const priorityDim = PriorityDimColors[item.priority] || 'rgba(255,255,255,0.05)';
  const categoryColor = CategoryColors[item.category] || Colors.textMuted;
  const icon = CATEGORY_ICONS[item.category] || '💬';
  const timeAgo = dayjs.unix(item.timestamp).fromNow();

  return (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: priorityColor }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Top row: icon + category + priority badge + time */}
      <View style={styles.topRow}>
        <Text style={styles.icon}>{icon}</Text>
        <View style={[styles.categoryBadge, { backgroundColor: `${categoryColor}18`, borderColor: `${categoryColor}40` }]}>
          <Text style={[styles.categoryText, { color: categoryColor }]}>
            {item.category.toUpperCase()}
          </Text>
        </View>
        <View style={[styles.priorityBadge, { backgroundColor: priorityDim, borderColor: `${priorityColor}40` }]}>
          <Text style={[styles.priorityText, { color: priorityColor }]}>
            {item.priority.toUpperCase()}
          </Text>
        </View>
        <Text style={styles.time}>{timeAgo}</Text>
      </View>

      {/* Message text */}
      <Text style={styles.messageText} numberOfLines={3}>
        {item.text}
      </Text>

      {/* AI summary if available */}
      {item.summary && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>🤖 Summary</Text>
          <Text style={styles.summaryText}>{item.summary}</Text>
        </View>
      )}

      {/* Footer: deadline + action tags */}
      <View style={styles.tagsRow}>
        {item.deadline_detected && (
          <View style={[styles.tag, { backgroundColor: Colors.coralDim, borderColor: `${Colors.coral}40` }]}>
            <Text style={[styles.tagText, { color: Colors.coral }]}>⏰ Deadline</Text>
          </View>
        )}
        {item.action_required && (
          <View style={[styles.tag, { backgroundColor: Colors.amberDim, borderColor: `${Colors.amber}40` }]}>
            <Text style={[styles.tagText, { color: Colors.amber }]}>✅ Action Required</Text>
          </View>
        )}
        {item.keywords_found.slice(0, 2).map((kw) => (
          <View key={kw} style={styles.tag}>
            <Text style={styles.tagText}>{kw}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 3,
    padding: 14,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  icon: { fontSize: 16 },
  categoryBadge: {
    borderRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  priorityBadge: {
    borderRadius: 4,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  time: {
    fontSize: 11,
    color: Colors.textMuted,
    marginLeft: 'auto',
  },
  messageText: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
    marginBottom: 8,
  },
  summaryRow: {
    backgroundColor: Colors.surface2,
    borderRadius: 6,
    padding: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  summaryLabel: {
    fontSize: 10,
    color: Colors.green,
    fontWeight: '600',
    marginBottom: 3,
    letterSpacing: 0.5,
  },
  summaryText: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  tag: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '500',
  },
});
