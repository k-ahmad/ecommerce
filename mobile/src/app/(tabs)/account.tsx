import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Button, Empty, Field, SectionTitle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function Account() {
  const { user, logout, updateProfile } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', phone: '', city: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        city: user.city || '',
        address: user.address || '',
      });
    }
  }, [user]);

  if (!user) {
    return (
      <Empty
        icon="person-circle-outline"
        title="Welcome to NovaStore"
        text="Login or create an account to view orders and shop."
        action={
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 14 }}>
            <Button title="Login" onPress={() => router.push('/login')} />
            <Button title="Create Account" variant="outline" onPress={() => router.push('/register')} />
          </View>
        }
      />
    );
  }

  async function save() {
    if (!form.name.trim()) return Alert.alert('Name is required');
    setSaving(true);
    try {
      await updateProfile(form);
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (!pw.current || !pw.next) return Alert.alert('Please enter both passwords');
    setPwSaving(true);
    try {
      await api('/auth/change-password', {
        method: 'PUT',
        body: { currentPassword: pw.current, newPassword: pw.next },
      });
      setPw({ current: '', next: '' });
      Alert.alert('Done', 'Password changed.');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setPwSaving(false);
    }
  }

  const links: { icon: keyof typeof Ionicons.glyphMap; label: string; to: Href }[] = [
    { icon: 'receipt-outline', label: 'My Orders', to: '/orders' },
    { icon: 'notifications-outline', label: 'Notifications', to: '/notifications' },
    { icon: 'settings-outline', label: 'Settings', to: '/settings' },
    { icon: 'chatbubble-ellipses-outline', label: 'Contact Us', to: '/contact' },
  ];
  if (user.role === 'admin') links.unshift({ icon: 'shield-checkmark-outline', label: 'Admin Panel', to: '/admin' });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.email}>{user.email}</Text>
            {user.role === 'admin' && <Text style={styles.admin}>ADMIN</Text>}
          </View>
        </View>

        <View style={styles.links}>
          {links.map((l) => (
            <Pressable key={l.label} style={styles.link} onPress={() => router.push(l.to)}>
              <Ionicons name={l.icon} size={22} color={colors.primary} />
              <Text style={styles.linkText}>{l.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>

        <SectionTitle eyebrow="PROFILE" title="My Details" />
        <Field label="Full Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} autoCapitalize="words" />
        <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
        <Field label="City" value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} autoCapitalize="words" />
        <Field label="Address" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} multiline autoCapitalize="sentences" />
        <Button title="Save Changes" onPress={save} loading={saving} />

        <View style={{ height: 28 }} />
        <SectionTitle eyebrow="SECURITY" title="Change Password" />
        <Field label="Current Password" secure value={pw.current} onChangeText={(v) => setPw({ ...pw, current: v })} />
        <Field label="New Password" secure value={pw.next} onChangeText={(v) => setPw({ ...pw, next: v })} placeholder="At least 8 characters, letters and numbers" />
        <Button title="Update Password" variant="outline" onPress={changePassword} loading={pwSaving} />

        <Button
          title="Logout"
          variant="danger"
          icon="log-out-outline"
          style={{ marginTop: 28 }}
          onPress={() =>
            Alert.alert('Logout', 'Are you sure you want to logout?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Logout', style: 'destructive', onPress: () => logout() },
            ])
          }
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, marginBottom: 14,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primaryText, fontSize: 24, fontWeight: '900' },
  name: { color: '#fff', fontSize: 18, fontWeight: '800' },
  email: { color: colors.muted, fontSize: 13, marginTop: 2 },
  admin: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginTop: 4 },
  links: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg,
    marginBottom: 26, overflow: 'hidden',
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  linkText: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '600' },
});
