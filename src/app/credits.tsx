import { Linking } from 'react-native';
import { Card, Icon, Row, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
const go = (u: string) => { Linking.openURL(u).catch(() => {}); };
export default function Credits() {
  return <Screen title="3D body credits" back>
    <Card style={{ gap: 8 }}><T k="mute">Z-Anatomy, the libre 3D atlas of anatomy, CC BY-SA 4.0. Original model by Kousaku Okubo, design by Gauthier Kervyn, Blender add-on by Marcin Zielinski.</T><T k="mute">BodyParts3D, The Database Center for Life Science, CC BY-SA 2.1 Japan and CC BY 4.0.</T><T k="mute">Phone version adapted by the Fit Mit With anatomy atlas, CC BY-SA 4.0. The app carries a lighter copy with an animal head. On screen it recolours it, hides or fades some parts, makes muscles bigger or smaller, moves the abs slightly forward and swaps the head for an animal, and gives the body joints so it can dance. The animals, the bandana and the organs are our own drawing, not anatomy references. Provided without warranties. Not reviewed by an anatomy specialist.</T>
        <Row title="Model source" onPress={() => go('https://github.com/slfresh/fitmitwith-anatomy-atlas')} right={<Icon name="open-outline" size={16} />} />{([['Z-Anatomy', 'https://github.com/Z-Anatomy/Models-of-human-anatomy'], ['Licence CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'], ['Licence CC BY-SA 2.1 Japan', 'https://creativecommons.org/licenses/by-sa/2.1/jp/'], ['Licence CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']] as const).map(([n, u]) => <Row key={u} title={n} onPress={() => go(u)} right={<Icon name="open-outline" size={16} />} />)}</Card>
  </Screen>;
}
