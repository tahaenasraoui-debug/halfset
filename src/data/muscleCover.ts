/* Written by tools/muscle-art.mjs. The share of each picture that a muscle fills. */
import type { Muscle } from './muscles';
import type { View } from './muscleArt';
export const COVER: Record<View, Partial<Record<Muscle, number>>> = {
  front: { chest_up: 0.0056, chest_mid: 0.0274, fdelt: 0.0079, sdelt: 0.0047, cuff: 0.0014, serratus: 0.0028, lats: 0.0031, uptrap: 0.0016, biceps: 0.0126, brachialis: 0.0038, brachiorad: 0.0082, tri_long: 0.0013, fflex: 0.0165, rot: 0.0063, quads: 0.0212, rf: 0.0232, glute_med: 0.0053, adductors: 0.0157, hipflex: 0.0221, gastroc: 0.0032, soleus: 0.0080, tib: 0.0103, abs: 0.0322, obliques: 0.0262, neck: 0.0036 },
  back: { sdelt: 0.0025, rdelt: 0.0111, cuff: 0.0145, lats: 0.0463, upback: 0.0155, lowtrap: 0.0236, uptrap: 0.0026, erectors: 0.0464, brachiorad: 0.0013, tri_long: 0.0103, tri_lat: 0.0083, fflex: 0.0069, fext: 0.0212, rot: 0.0019, quads: 0.0036, hams: 0.0387, glute_max: 0.0284, glute_med: 0.0048, adductors: 0.0107, gastroc: 0.0285, soleus: 0.0161, obliques: 0.0038 },
  fu: { chest_up: 0.0136, chest_mid: 0.0662, fdelt: 0.0192, sdelt: 0.0112, cuff: 0.0031, serratus: 0.0068, lats: 0.0077, uptrap: 0.0041, biceps: 0.0306, brachialis: 0.0095, brachiorad: 0.0199, tri_long: 0.0035, tri_lat: 0.0030, fflex: 0.0355, rot: 0.0152, glute_med: 0.0074, hipflex: 0.0080, abs: 0.0770, obliques: 0.0632, neck: 0.0085 },
  bu: { sdelt: 0.0063, rdelt: 0.0269, cuff: 0.0353, lats: 0.1114, upback: 0.0376, lowtrap: 0.0571, uptrap: 0.0064, erectors: 0.1141, brachiorad: 0.0023, tri_long: 0.0257, tri_lat: 0.0184, fflex: 0.0174, fext: 0.0369, rot: 0.0049, glute_max: 0.0329, glute_med: 0.0120, obliques: 0.0103 },
  fl: { fflex: 0.0120, rot: 0.0045, quads: 0.0401, rf: 0.0439, glute_med: 0.0103, adductors: 0.0292, hipflex: 0.0410, gastroc: 0.0062, soleus: 0.0154, tib: 0.0195, abs: 0.0119, obliques: 0.0103 },
  bl: { lats: 0.0065, erectors: 0.0103, fflex: 0.0043, fext: 0.0266, quads: 0.0074, hams: 0.0717, glute_max: 0.0523, glute_med: 0.0088, adductors: 0.0203, gastroc: 0.0530, soleus: 0.0300 },
};
