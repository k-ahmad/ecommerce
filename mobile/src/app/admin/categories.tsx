import React, { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import type { Category } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Button, Empty, ErrorBox, Field, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function Categories() {
  const { data, loading, error, retry, reload } = useFetch(async () => (await api<Category[]>('/categories')).data);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('');
  const [saving, setSaving] = useState(false);

  async function add() {
    if (!name.trim()) return Alert.alert('Please enter a category name');
    setSaving(true);
    try {
      await api('/categories', { method: 'POST', body: { name: name.trim(), icon: icon.trim() } });
      setName('');
      setIcon('');
      await reload();
    } catch (e: any) {
      Alert.alert('Could not create category', e.message);
    } finally {
      setSaving(false);
    }
  }

  function remove(c: Category) {
    Alert.alert('Delete category?', `"${c.name}" will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/categories/${c.id}`, { method: 'DELETE' });
            await reload();
          } catch (e: any) {
            Alert.alert('Could not delete', e.message);
          }
        },
      },
    ]);
  }

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="New category" placeholder="Name" value={name} onChangeText={setName} autoCapitalize="words" /></View>
            <View style={{ width: 90 }}><Field label="Emoji" placeholder="🎧" value={icon} onChangeText={setIcon} maxLength={4} /></View>
          </View>
          <Button title="Add Category" icon="add" onPress={add} loading={saving} />
        </View>
      }
      ListEmptyComponent={<Empty icon="albums-outline" title="No categories" />}
      renderItem={({ item: c }) => (
        <View style={styles.card}>
          <Text style={{ fontSize: 24 }}>{c.icon || '📦'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{c.name}</Text>
            <Text style={styles.muted}>{c.productCount ?? 0} products</Text>
          </View>
          <Pressable hitSlop={8} onPress={() => remove(c)}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 14 },
  name: { color: '#fff', fontWeight: '700', fontSize: 15 },
  muted: { color: colors.muted, fontSize: 12 },
});
