// Small building blocks shared by the screens.
import { createContext, useContext, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View,
} from 'react-native';

export const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function useStyles() {
  const c = useTheme();
  return useMemo(() => StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    pad: { padding: 16, paddingBottom: 32 },
    card: {
      backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 12,
    },
    h2: { color: c.text, fontSize: 18, fontWeight: '700' },
    text: { color: c.text, fontSize: 16 },
    sub: { color: c.muted, fontSize: 14, marginTop: 2 },
    row: { flexDirection: 'row', alignItems: 'center' },
    between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    input: {
      backgroundColor: c.bg, borderColor: c.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
      color: c.text, fontSize: 16,
    },
    label: { color: c.muted, fontSize: 13, marginBottom: 4, marginTop: 12 },
  }), [c]);
}

// kind: 'primary' (filled), 'ghost' (outlined), 'danger'.
export function Btn({
  title, onPress, kind = 'primary', small = false, disabled = false, style,
}) {
  const c = useTheme();
  const filled = kind === 'primary';
  const color = kind === 'danger' ? c.danger : c.brand;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [{
        backgroundColor: filled ? c.brand : 'transparent',
        borderColor: filled ? c.brand : (kind === 'danger' ? c.danger : c.line),
        borderWidth: 1,
        borderRadius: 999,
        paddingVertical: small ? 8 : 13,
        paddingHorizontal: small ? 14 : 18,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        alignItems: 'center',
      }, style]}
    >
      <Text style={{ color: filled ? c.onBrand : color, fontWeight: '600', fontSize: small ? 14 : 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Section({ children }) {
  const s = useStyles();
  return <View style={s.card}>{children}</View>;
}
