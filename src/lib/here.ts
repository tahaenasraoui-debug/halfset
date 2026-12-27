import { Platform } from 'react-native';

const web = Platform.OS === 'web';
/** Where the log is kept, the way a person would say it. The browser version runs on computers too. */
export const THIS = web ? 'this browser' : 'this phone', HERE = web ? 'in this browser' : 'on this phone', FROM = `from ${THIS}`;
/** Why nothing could be saved. A browser gives each site its own small share, however empty the disk is. */
export const NO_ROOM = web ? 'This browser has no room left for Halfset.' : 'This phone\'s storage is full.';
