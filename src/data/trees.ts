import { LADDERS } from './exercises';
/** How the skill ladders grow out of each other. A trunk is shared, the branches leave from its end. */
type Step = { ex: string; target: number };
export interface Branch { id: string; name: string; steps: Step[] }
export interface SkillTree { id: string; name: string; trunk: Step[]; branches: Branch[] }
const L = (id: string) => LADDERS.find(l => l.id === id)!, from = (id: string, n = 0): Branch => ({ id, name: L(id).name, steps: L(id).steps.slice(n) });
export const TREES: SkillTree[] = [
  { id: 'pull', name: 'Pull', trunk: L('pullup').steps.slice(0, 3), branches: [from('pullup', 3), from('mu', 1), from('fl'), from('bl')] },
  { id: 'push', name: 'Push', trunk: L('oapu').steps.slice(0, 1), branches: [from('oapu', 1), from('hspu'), from('planche')] },
  { id: 'rest', name: 'Core and legs', trunk: [], branches: [from('lsit'), from('pistol')] },
];
