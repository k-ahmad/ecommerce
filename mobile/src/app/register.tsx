import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Button, Field } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function Register() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      return Alert.alert('Name, email and password are required');
    }
    setLoading(true);
    try {
      await register(form);
      router.replace('/');
    } catch (e: any) {
      Alert.alert('Could not create account', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 10 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '900' }}>Create Account</Text>
        <Text style={{ color: colors.muted, marginTop: 6, marginBottom: 26 }}>
          Join NovaStore and start shopping.
        </Text>

        <Field label="Full Name" icon="person-outline" value={form.name} onChangeText={set('name')} autoCapitalize="words" placeholder="Your name" />
        <Field label="Email Address" icon="mail-outline" value={form.email} onChangeText={set('email')} keyboardType="email-address" placeholder="Enter your email" />
        <Field label="Phone" icon="call-outline" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="03XXXXXXXXX" />
        <Field label="Password" icon="lock-closed-outline" secure value={form.password} onChangeText={set('password')} placeholder="At least 8 characters, letters and numbers" />

        <Button title="Create Account" onPress={submit} loading={loading} icon="arrow-forward" style={{ marginTop: 6 }} />

        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, gap: 6 }}>
          <Text style={{ color: colors.muted }}>Already have an account?</Text>
          <Text onPress={() => router.replace('/login')} style={{ color: colors.primary, fontWeight: '800' }}>
            Login
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
