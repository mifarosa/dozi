// The same colours as the web app (css/style.css), light and dark, plus the accent choices.
const LIGHT = {
  bg: '#f4f8f7', card: '#ffffff', text: '#12302c', muted: '#5d7a75', brand: '#0f766e', brandDark: '#0b5a54',
  pill: '#14b8a6', pillEmpty: '#dbe7e5', danger: '#b42318', line: '#d5e2df', onBrand: '#ffffff',
  kindMed: '#2a78d6', kindSupplement: '#eb6834', kindTea: '#1baf7a', kindOther: '#6b7280',
};
const DARK = {
  bg: '#0d1716', card: '#152422', text: '#e6f2f0', muted: '#8fb0aa', brand: '#2dd4bf', brandDark: '#14b8a6',
  pill: '#2dd4bf', pillEmpty: '#243a37', danger: '#f97066', line: '#27403c', onBrand: '#06201d',
  kindMed: '#3987e5', kindSupplement: '#d95926', kindTea: '#199e70', kindOther: '#9aa5a3',
};
const ACCENT = {
  teal: null,
  blue: { light: ['#1d4ed8', '#1e40af', '#3b82f6'], dark: ['#60a5fa', '#3b82f6', '#60a5fa'] },
  purple: { light: ['#7e22ce', '#6b21a8', '#a855f7'], dark: ['#c084fc', '#a855f7', '#c084fc'] },
  rose: { light: ['#be185d', '#9d174d', '#ec4899'], dark: ['#f472b6', '#ec4899', '#f472b6'] },
  orange: { light: ['#c2410c', '#9a3412', '#f97316'], dark: ['#fb923c', '#f97316', '#fb923c'] },
};

// theme: 'system' | 'light' | 'dark'; systemDark: what the phone is set to.
export function makeTheme(theme, accent, systemDark) {
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  const base = { ...(dark ? DARK : LIGHT), dark };
  const a = ACCENT[accent];
  if (a) {
    const [brand, brandDark, pill] = a[dark ? 'dark' : 'light'];
    Object.assign(base, { brand, brandDark, pill });
  }
  return base;
}
