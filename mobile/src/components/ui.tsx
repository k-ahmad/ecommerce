import React from 'react';
import {
  ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@/constants/theme';

export function Button({
  title, onPress, variant = 'primary', loading, disabled, icon, style,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  const fg = variant === 'primary' ? colors.primaryText : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: variant === 'outline' ? colors.border : bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({
  label, icon, secure, right, ...props
}: TextInputProps & {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  secure?: boolean;
  right?: React.ReactNode;
}) {
  const [hidden, setHidden] = React.useState(true);
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputWrap}>
        {icon && <Ionicons name={icon} size={19} color={colors.muted} />}
        <TextInput
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          {...props}
          secureTextEntry={secure ? hidden : props.secureTextEntry}
          style={[styles.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]}
        />
        {secure && (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={21} color={colors.muted} />
          </Pressable>
        )}
        {right}
      </View>
    </View>
  );
}

export function Empty({ icon, title, text, action }: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={56} color={colors.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!text && <Text style={styles.emptyText}>{text}</Text>}
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.empty}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.empty}>
      <Ionicons name="cloud-offline-outline" size={52} color={colors.muted} />
      <Text style={styles.emptyTitle}>Kuch masla aa gaya</Text>
      <Text style={styles.emptyText}>{message}</Text>
      {onRetry && <Button title="Dobara koshish karein" onPress={onRetry} style={{ marginTop: 16 }} />}
    </View>
  );
}

export function SectionTitle({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <View style={{ flex: 1 }}>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {right}
    </View>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    Pending: colors.warning, Shipped: colors.info, Delivered: colors.success, Cancelled: colors.danger,
  };
  const c = map[status] || colors.muted;
  return (
    <View style={[styles.pill, { borderColor: c, backgroundColor: c + '22' }]}>
      <Text style={{ color: c, fontSize: 12, fontWeight: '700' }}>{status}</Text>
    </View>
  );
}

export const card: ViewStyle = {
  backgroundColor: colors.surface,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: radius.lg,
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 50, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 18,
  },
  btnText: { fontSize: 15, fontWeight: '800' },
  label: { color: colors.muted, fontSize: 13, marginBottom: 7 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.md, paddingHorizontal: 14, minHeight: 52,
  },
  input: { flex: 1, color: '#fff', fontSize: 15, paddingVertical: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { color: '#fff', fontSize: 19, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 14 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  sectionTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 3 },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
});
