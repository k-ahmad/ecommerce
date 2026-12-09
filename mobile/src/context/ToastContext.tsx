import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius } from '@/constants/theme';

type ToastMsg = { title: string; text?: string; to?: Href; label?: string };

const Ctx = createContext<{ show: (m: ToastMsg) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  const show = useCallback((m: ToastMsg) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(m);
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      {toast && (
        <SafeAreaView edges={['bottom']} style={styles.wrap} pointerEvents="box-none">
          <View style={styles.toast}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{toast.title}</Text>
              {!!toast.text && (
                <Text style={styles.text} numberOfLines={1}>
                  {toast.text}
                </Text>
              )}
            </View>
            {toast.to && (
              <Pressable
                style={styles.btn}
                onPress={() => {
                  setToast(null);
                  router.push(toast.to as Href);
                }}
              >
                <Text style={styles.btnText}>{toast.label || 'Open'}</Text>
              </Pressable>
            )}
          </View>
        </SafeAreaView>
      )}
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast must be used inside ToastProvider');
  return v.show;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 70, paddingHorizontal: 16 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface2,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  title: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  text: { color: colors.muted, fontSize: 12, marginTop: 2 },
  btn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9 },
  btnText: { color: colors.primaryText, fontWeight: '800', fontSize: 13 },
});
