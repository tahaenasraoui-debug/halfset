import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { askReset, changePassword, confirm, deleteAccount, devices, forget, HAS_SERVER, removeDevice, owner, reset, say, signIn, signUp, SITE, sync, syncAll, takeNote, useAccount, type Device } from '../lib/account';
import { get, useStore } from '../lib/store';
import { useTheme } from '../ui/theme';
import { Btn, Card, Icon, Input, Line, Row, Screen, T, Tabs } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
const when = (n: number) => new Date(n).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const Pass = ({ label, value, onChange, fresh }: { label: string; value: string; onChange: (s: string) => void; fresh?: boolean }) => <View style={{ gap: 4 }}><T k="med">{label}</T><Input label={label} secret={fresh ? 'new' : 'current'} max={256} value={value} onChange={onChange} />{fresh && <T k="mute">15 characters or more. A few words in a row work well.</T>}</View>;
export default function AccountScreen() { const a = useAccount(); return !HAS_SERVER ? <Screen title="Account" back><T>This build has no server to sign in to.</T></Screen> : a ? <Mine email={a.email} at={a.at} /> : <Enter />; }

type Mode = 'new' | 'in' | 'code' | 'forgot' | 'reset';
function Enter() {
  const t = useTheme(), [why] = useState(takeNote), [ticket, setTicket] = useState(''), [ok1, setOk1] = useState(false), [mix, setMix] = useState<'' | 'keep' | 'clean'>('');
  const [mode, setMode] = useState<Mode>(/^(You were|Signed out)/.test(why) ? 'in' : 'new'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [code, setCode] = useState(''), [msg, setMsg] = useState(why), [busy, setBusy] = useState(false);
  // Someone else's log may still be on this phone. It never moves into another account unasked.
  const mine = email.trim().toLowerCase(), other = !!owner() && mine.includes('@') && owner() !== mine && [get().sessions, get().weights, get().runs, get().mine, get().eats, get().sleeps, get().trees, Object.keys(get().lib.custom), get().plan ? [1] : []].some(x => x.length > 0), clean = other && mix === 'clean';
  const to = (m: Mode, note = '') => { setMode(m); setMsg(note); setCode(''); };
  const run = async (f: () => Promise<unknown>) => { if (busy) return; setBusy(true); setMsg(''); try { await f(); } catch (e) { setMsg(say(e)); } finally { setBusy(false); } };
  const inn = async (f: Promise<void>) => { await f; await sync().catch(() => {}); };
  const act: Record<Mode, [string, boolean, () => Promise<unknown>]> = {
    new: ['Create account', !!email && pw.length >= 15 && ok1 && (!other || !!mix), async () => { setTicket(await signUp(email, pw)); to('code'); }],
    in: ['Sign in', !!email && !!pw && (!other || !!mix), () => inn(signIn(email, pw, clean))],
    code: ['Confirm', code.replace(/\D/g, '').length === 10, () => inn(confirm(email, pw, code, ticket, clean))],
    forgot: ['Send a code', !!email, async () => { setTicket(await askReset(email)); setPw(''); to('reset'); }],
    reset: ['Set new password', code.replace(/\D/g, '').length === 10 && pw.length >= 15, async () => { await reset(email, code, pw, ticket); setPw(''); to('in', 'Password changed. Every device was signed out, so sign in with the new one.'); }],
  };
  const [label, ok, go] = act[mode], codes = mode === 'code' || mode === 'reset';
  return (
    <Screen title={mode === 'forgot' || mode === 'reset' ? 'New password' : codes ? 'Check your email' : 'Back up online'} back footer={<Btn label={busy ? 'One moment' : label} disabled={!ok || busy} onPress={() => run(go)} />}>
      {(mode === 'new' || mode === 'in') && <><T>Get your log back after a lost phone, or use two phones. Everything else works without this.</T><Tabs value={mode} options={[['new', 'New account'], ['in', 'I have one']]} onChange={m => to(m)} /></>}
      {codes ? <><T>{`If ${email.trim()} ${mode === 'code' ? 'can be used' : 'has an account'}, an email with a 10-digit code is on its way. It works for 15 minutes.`}</T><View style={{ gap: 4 }}><T k="med">Code</T><Input label="Code" code max={14} value={code} onChange={s => setCode(s.replace(/[^\d ]/g, ''))} /></View></> : <View style={{ gap: 4 }}><T k="med">Email</T><Input label="Email" email max={254} value={email} onChange={setEmail} /></View>}
      {(mode === 'new' || mode === 'in' || mode === 'reset') && <Pass label={mode === 'reset' ? 'New password' : 'Password'} value={pw} onChange={setPw} fresh={mode !== 'in'} />}
      {other && (mode === 'new' || mode === 'in') && <Card style={{ gap: 8 }}><T k="med" live>This phone still has a log from another account.</T><Tabs value={mix} options={[['keep', 'Add it to this one'], ['clean', 'Delete it here']]} onChange={setMix} /><T k="mute">{mix === 'clean' ? 'It is deleted from this phone when you sign in. What the other account saved online stays there.' : 'Only add it if it is yours.'}</T></Card>}
      {!!msg && <T k="med" live>{msg}</T>}
      {mode === 'in' && <Btn kind="text" label="Forgot password" onPress={() => to('forgot')} style={{ alignSelf: 'flex-start' }} />}
      {codes && <Btn kind="text" label="No email? Go back" onPress={() => to(mode === 'code' ? 'new' : 'forgot')} style={{ alignSelf: 'flex-start' }} />}
      {mode === 'new' && <><Pressable accessibilityRole="checkbox" aria-checked={ok1} onPress={() => setOk1(!ok1)} style={{ flexDirection: 'row', gap: 12, minHeight: 48, alignItems: 'center' }}><Icon name={ok1 ? 'checkbox' : 'square-outline'} color={ok1 ? t.hot : t.ink} /><View style={{ flex: 1 }}><T>I agree that Halfset stores my training, food, sleep, body weight and notes online. They can say something about my health.</T></View></Pressable><T k="mute">Your email, workouts, runs, food, sleep, body weight and splits are stored on the Halfset server, encrypted there. The server can open them, so this is not end-to-end encryption. You can delete everything at any time.</T><Btn kind="text" icon="open-outline" label="Privacy" onPress={() => { Linking.openURL(`${SITE}/privacy`).catch(() => {}); }} style={{ alignSelf: 'flex-start' }} /></>}
    </Screen>
  );
}
function Mine({ email, at }: { email: string; at: number }) {
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [list, setList] = useState<Device[] | null>(null), [open, setOpen] = useState<'' | 'pw' | 'del' | 'out'>(''), [a, setA] = useState(''), [b, setB] = useState('');
  const { active, runTimer, runStop } = useStore('active', 'runTimer', 'runStop'), unsaved = !!active || !!runTimer || !!runStop;
  const load = useCallback(() => { devices().then(setList, () => {}); }, []); useEffect(load, [load]);
  const run = async (f: () => Promise<unknown>, done = '') => { if (busy) return; setBusy(true); setMsg(''); try { await f(); setMsg(done); } catch (e) { setMsg((e as Error).message === 'wrong' ? 'That is not your current password.' : say(e)); } finally { setBusy(false); } };
  const show = (x: typeof open) => { setOpen(o => (o === x ? '' : x)); setA(''); setB(''); setMsg(''); };
  return (
    <Screen title="Account and sync" back>
      <View><T k="med">{email}</T><T k="mute">{at ? `Last synced ${when(at)}` : 'Not synced yet'}</T></View>
      <Btn kind="line" icon="sync-outline" label={busy ? 'One moment' : 'Sync now'} disabled={busy} onPress={() => run(sync, 'Up to date.')} />{!!msg && <T k="med" live>{msg}</T>}
      {!!list?.length && <Card style={{ paddingVertical: 8 }}><T k="h2">Signed in on</T>{list.map((d, i) => <View key={d.id}>{i > 0 && <Line />}<Row title={d.here ? `${d.device}, this one` : d.device} sub={`Last used ${when(d.seen)}`} right={d.here ? undefined : <Btn kind="text" label="Sign out" onPress={() => run(async () => { await removeDevice(d.id); load(); })} />} /></View>)}</Card>}
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="key-outline" title="Change password" open={open === 'pw'} onPress={() => show('pw')} right={<Icon name={open === 'pw' ? 'chevron-up' : 'chevron-down'} size={16} />} />
        {open === 'pw' && <View style={{ gap: 12, paddingBottom: 12 }}><Pass label="Current password" value={a} onChange={setA} /><Pass label="New password" fresh value={b} onChange={setB} /><Btn label="Change password" disabled={!a || b.length < 15 || busy} onPress={() => run(async () => { await changePassword(a, b); setOpen(''); load(); }, 'Password changed. Other devices were signed out.')} /></View>}<Line />
        <Row icon="log-out-outline" title="Sign out" open={open === 'out'} onPress={() => show('out')} right={<Icon name={open === 'out' ? 'chevron-up' : 'chevron-down'} size={16} />} />
        {open === 'out' && <View style={{ gap: 8, paddingBottom: 12 }}><Btn kind="line" label="Sign out, keep my log on this phone" disabled={busy} onPress={() => run(() => forget())} /><Btn kind="danger" label="Sign out and delete it from this phone" disabled={busy || unsaved} onPress={() => run(async () => { await syncAll(); await forget(true); })} />{unsaved && <T k="med">Finish your open workout and save or clear your run first. They are not online yet.</T>}<T k="mute">Deleting syncs first, so nothing is lost. If that fails, nothing is deleted.</T></View>}<Line />
        <Row icon="trash-outline" title="Delete account" open={open === 'del'} onPress={() => show('del')} right={<Icon name={open === 'del' ? 'chevron-up' : 'chevron-down'} size={16} />} />
        {open === 'del' && <View style={{ gap: 12, paddingBottom: 12 }}><T>This removes your email, password and everything saved online, right away and for good. Your log stays on this phone.</T><Pass label="Password" value={a} onChange={setA} /><Btn kind="danger" label="Delete account" disabled={!a || busy} onPress={() => run(() => deleteAccount(a))} /></View>}
      </Card>
    </Screen>
  );
}
