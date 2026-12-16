import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { Button, Field } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    if (!email.trim()) return Alert.alert('Please enter your email');
    setLoading(true);
    try {
      const { raw } = await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim().toLowerCase() } });
      Alert.alert('Check your email', raw?.message || 'Reset code has been sent.');
      setStep(2);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }

  async function reset() {
    if (!code.trim() || !password) return Alert.alert('Please enter the code and a new password');
    if (password !== confirm) return Alert.alert('Both passwords must match');
    setLoading(true);
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), code: code.trim(), newPassword: password },
      });
      Alert.alert('Done', 'Password changed. Please login.');
      router.replace('/login');
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 10 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900' }}>Forgot Password</Text>
        <Text style={{ color: colors.muted, marginTop: 6, marginBottom: 24 }}>
          {step === 1
            ? 'Enter your email and we will send you a 6-digit code.'
            : 'Enter the 6-digit code from your email and choose a new password.'}
        </Text>

        <Field label="Email Address" icon="mail-outline" value={email} onChangeText={setEmail}
          keyboardType="email-address" editable={step === 1} placeholder="Enter your email" />

        {step === 2 && (
          <>
            <Field label="Verification Code" icon="keypad-outline" value={code} onChangeText={setCode}
              keyboardType="number-pad" maxLength={6} placeholder="Enter 6-digit code" />
            <Field label="New Password" icon="lock-closed-outline" secure value={password} onChangeText={setPassword}
              placeholder="At least 8 characters, letters and numbers" />
            <Field label="Confirm New Password" icon="lock-closed-outline" secure value={confirm} onChangeText={setConfirm}
              placeholder="Confirm new password" />
          </>
        )}

        {step === 1 ? (
          <Button title="Send Reset Code" onPress={sendCode} loading={loading} />
        ) : (
          <>
            <Button title="Reset Password" onPress={reset} loading={loading} />
            <Button title="Change Email / Resend Code" variant="outline" onPress={() => setStep(1)} style={{ marginTop: 10 }} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
