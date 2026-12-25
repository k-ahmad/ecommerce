import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { disablePush, enablePush } from '@/lib/push';
import { useStoreSettings } from '@/lib/store';
import { Button, SectionTitle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

const PUSH_PREF = 'ns_push_enabled';

export default function Settings() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const store = useStoreSettings();
  const [push, setPush] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(PUSH_PREF).then((v) => setPush(v !== 'off'));
  }, []);

  async function togglePush(on: boolean) {
    setPush(on);
    await AsyncStorage.setItem(PUSH_PREF, on ? 'on' : 'off');
    if (on) await enablePush();
    else await disablePush();
  }

  const Row = ({ icon, label, sub, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; sub?: string; onPress: () => void }) => (
    <Pressable style={styles.row} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowText}>{label}</Text>
        {!!sub && <Text style={styles.sub}>{sub}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {user && (
        <>
          <SectionTitle eyebrow="ALERTS" title="Notifications" />
          <View style={styles.box}>
            <View style={styles.row}>
              <Ionicons name="notifications-outline" size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowText}>Push notifications</Text>
                <Text style={styles.sub}>Order updates, payment checks and replies on this phone.</Text>
              </View>
              <Switch value={push} onValueChange={togglePush} trackColor={{ true: colors.primary }} />
            </View>
            <Row icon="list-outline" label="Notification history" onPress={() => router.push('/notifications')} />
          </View>

          <SectionTitle eyebrow="ACCOUNT" title="My Account" />
          <View style={styles.box}>
            <Row icon="person-outline" label="Edit profile" sub="Name, phone, city and address" onPress={() => router.push('/account' as Href)} />
            <Row icon="lock-closed-outline" label="Change password" onPress={() => router.push('/account' as Href)} />
            <Row icon="receipt-outline" label="My orders" onPress={() => router.push('/orders')} />
          </View>
        </>
      )}

      <SectionTitle eyebrow="HELP" title="Support" />
      <View style={styles.box}>
        <Row icon="chatbubble-ellipses-outline" label="Contact us" onPress={() => router.push('/contact')} />
        <Row icon="logo-whatsapp" label="Chat on WhatsApp" sub={`+${store.whatsapp}`} onPress={() => Linking.openURL(`https://wa.me/${store.whatsapp}`)} />
        <Row icon="call-outline" label="Call us" sub={store.phone} onPress={() => Linking.openURL(`tel:${store.phone}`)} />
        <Row icon="mail-outline" label="Email" sub={store.email} onPress={() => Linking.openURL(`mailto:${store.email}`)} />
      </View>

      <SectionTitle eyebrow="STORE" title="Delivery" />
      <View style={styles.box}>
        <View style={styles.row}>
          <Ionicons name="bicycle-outline" size={22} color={colors.primary} />
          <Text style={[styles.rowText, { flex: 1 }]}>
            Delivery fee Rs. {store.deliveryFee.toLocaleString('en-PK')}. Free above Rs. {store.freeDeliveryAbove.toLocaleString('en-PK')}.
          </Text>
        </View>
      </View>

      <SectionTitle eyebrow="ABOUT" title="NovaStore" />
      <View style={styles.box}>
        <View style={styles.row}>
          <Ionicons name="information-circle-outline" size={22} color={colors.primary} />
          <Text style={[styles.rowText, { flex: 1 }]}>Version {Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </View>
      </View>

      {user ? (
        <Button
          title="Logout"
          variant="danger"
          icon="log-out-outline"
          style={{ marginTop: 24 }}
          onPress={() =>
            Alert.alert('Logout', 'Are you sure you want to logout?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Logout', style: 'destructive', onPress: () => logout() },
            ])
          }
        />
      ) : (
        <Button title="Login" style={{ marginTop: 24 }} onPress={() => router.push('/login')} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, marginBottom: 22, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
