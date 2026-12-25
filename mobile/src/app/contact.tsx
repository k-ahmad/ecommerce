import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button, Field } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { useStoreSettings } from '@/lib/store';


export default function Contact() {
  const { user } = useAuth();
  const { phone: PHONE, email: EMAIL } = useStoreSettings();
  const router = useRouter();
  const [form, setForm] = useState({
    name: user?.name || '', email: user?.email || '', phone: user?.phone || '', subject: '', message: '',
  });
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function send() {
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      return Alert.alert('Name, email and message are required');
    }
    setLoading(true);
    try {
      const { raw } = await api('/contact', { method: 'POST', body: form });
      Alert.alert('Thank you!', raw?.message || 'Your message has been sent.');
      router.back();
    } catch (e: any) {
      Alert.alert('Message not sent', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={styles.cards}>
          <Pressable style={styles.card} onPress={() => Linking.openURL(`tel:${PHONE}`)}>
            <Ionicons name="call-outline" size={24} color={colors.primary} />
            <Text style={styles.cardTitle}>Call</Text>
            <Text style={styles.cardSub}>{PHONE}</Text>
          </Pressable>
          <Pressable style={styles.card} onPress={() => Linking.openURL(`mailto:${EMAIL}`)}>
            <Ionicons name="mail-outline" size={24} color={colors.primary} />
            <Text style={styles.cardTitle}>Email</Text>
            <Text style={styles.cardSub} numberOfLines={1} adjustsFontSizeToFit>{EMAIL}</Text>
          </Pressable>
        </View>
        <Text style={styles.hours}>Open 24/7, every day of the week.</Text>

        <Field label="Your Name" value={form.name} onChangeText={set('name')} autoCapitalize="words" />
        <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" />
        <Field label="Phone (optional)" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <Field label="Subject (optional)" value={form.subject} onChangeText={set('subject')} autoCapitalize="sentences" />
        <Field label="Message" value={form.message} onChangeText={set('message')} multiline autoCapitalize="sentences" />
        <Button title="Send Message" icon="paper-plane-outline" onPress={send} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 4 },
  cardTitle: { color: '#fff', fontWeight: '800', fontSize: 15, marginTop: 6 },
  cardSub: { color: colors.muted, fontSize: 12 },
  hours: { color: colors.muted, fontSize: 13, textAlign: 'center', marginVertical: 16 },
});
