import { useColorScheme } from 'react-native';
const light = { bg: '#E7EBEA', card: '#F6F8F7', ink: '#14191B', mute: '#525D62', line: '#C8D0CF', edge: '#7D898C', hot: '#B02A1E', hotSoft: '#F0D9D5', onInk: '#F6F8F7', flesh: '#BFC8C9', dark: false };
const dark: typeof light = { bg: '#0F1314', card: '#1A2022', ink: '#EDF1F0', mute: '#9CA8AC', line: '#30393C', edge: '#6C797E', hot: '#FF6B57', hotSoft: '#40211D', onInk: '#0F1314', flesh: '#465156', dark: true };
export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
export const F = { body: 'Barlow_400Regular', med: 'Barlow_500Medium', bold: 'Barlow_600SemiBold', num: 'BarlowCondensed_600SemiBold', head: 'BarlowCondensed_700Bold' };
