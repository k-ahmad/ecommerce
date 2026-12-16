import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { Button, Field } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function Login() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim() || !password) return Alert.alert('Please enter your email and password');
    setLoading(true);
    try {
      const user = await login(email, password);
      router.replace(user.role === 'admin' ? '/admin' : '/');
    } catch (e: any) {
      Alert.alert('Login failed', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 10 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '900' }}>Welcome Back!</Text>
        <Text style={{ color: colors.muted, marginTop: 6, marginBottom: 26 }}>
          Sign in to continue your shopping journey.
        </Text>

        <Field label="Email Address" icon="mail-outline" value={email} onChangeText={setEmail}
          keyboardType="email-address" autoComplete="email" placeholder="Enter your email" />
        <Field label="Password" icon="lock-closed-outline" secure value={password} onChangeText={setPassword}
          autoComplete="password" placeholder="Enter your password" />

        <Text onPress={() => router.push('/forgot-password')}
          style={{ color: colors.primary, fontWeight: '700', alignSelf: 'flex-end', marginBottom: 20 }}>
          Forgot Password?
        </Text>

        <Button title="Login to Account" onPress={submit} loading={loading} icon="arrow-forward" />

        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, gap: 6 }}>
          <Text style={{ color: colors.muted }}>Don't have an account?</Text>
          <Text onPress={() => router.replace('/register')} style={{ color: colors.primary, fontWeight: '800' }}>
            Create Account
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
