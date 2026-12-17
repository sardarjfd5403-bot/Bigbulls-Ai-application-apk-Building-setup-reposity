import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useTrading, Account } from '../lib/store';

const KINDS: { kind: Account['kind']; desc: string; spread: string }[] = [
  { kind: 'Standard', desc: 'Flexible everyday trading account', spread: 'Standard contract profile' },
  { kind: 'Pro', desc: 'Professional trading conditions', spread: 'Pro contract profile' },
  { kind: 'Cent', desc: 'Cent-denominated account balance', spread: 'Cent contract profile' },
];
export const LEVERAGES = [100, 200, 500, 1000, 2000];

export default function OpenAccountDialog({ open, onOpenChange, defaultType }: { open: boolean; onOpenChange: (b: boolean) => void; defaultType: 'Real' | 'Demo' }) {
  const t = useTrading();
  const [type, setType] = useState<'Real' | 'Demo'>(defaultType);
  const [kind, setKind] = useState<Account['kind']>('Standard');

  const [lev, setLev] = useState('500');
  const [currency, setCurrency] = useState('USD');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nickname, setNickname] = useState('');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Open new account</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 rounded-lg bg-muted p-1">
          {(['Real', 'Demo'] as const).map((x) => <button key={x} onClick={() => setType(x)} className={cn('rounded-md py-2 text-sm font-bold', type === x ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{x}</button>)}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {KINDS.map((k) => (
            <button key={k.kind} onClick={() => setKind(k.kind)} className={cn('rounded-xl border-2 p-4 text-left transition', kind === k.kind ? 'border-primary bg-accent' : 'hover:border-primary/40')}>
              <div className="font-extrabold">{k.kind}</div><div className="mt-1 text-xs text-muted-foreground">{k.desc}</div><div className="mt-2 text-xs font-bold text-primary">{k.spread}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold">Account currency
            <Select value={currency} onValueChange={setCurrency}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{[['USD','US Dollar'],['EUR','Euro'],['GBP','British Pound'],['JPY','Japanese Yen'],['CHF','Swiss Franc'],['AUD','Australian Dollar'],['CAD','Canadian Dollar'],['NZD','New Zealand Dollar'],['SGD','Singapore Dollar'],['AED','UAE Dirham'],['PKR','Pakistani Rupee']].map(([code,label])=><SelectItem key={code} value={code}>{code} · {label}</SelectItem>)}</SelectContent></Select>
          </label>
          <label className="text-xs font-semibold">Leverage
            <Select value={lev} onValueChange={setLev}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{LEVERAGES.map((l) => <SelectItem key={l} value={String(l)}>1:{l}</SelectItem>)}</SelectContent></Select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">Trading password<input type="password" autoComplete="new-password" minLength={10} maxLength={64} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm font-normal" placeholder="10+ chars, upper/lower & number" /></label>
          <label className="text-xs font-semibold">Confirm password<input type="password" autoComplete="new-password" minLength={10} maxLength={64} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm font-normal" /></label>
        </div>
        <label className="text-xs font-semibold">Account nickname (optional)<input value={nickname} maxLength={40} onChange={e=>setNickname(e.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm font-normal" placeholder="e.g. Gold Scalping" /></label>
        <p className="text-xs text-muted-foreground">This creates your future MT5 login. The trading password is securely hashed. MT5 terminal access activates after backend connection.</p>
        <DialogFooter><Button disabled={password!==confirmPassword||password.length<10||!/[A-Z]/.test(password)||!/[a-z]/.test(password)||!/[0-9]/.test(password)} onClick={() => { t.openAccount({ type, kind, platform: 'BigBulls Terminal', leverage: Number(lev), currency, password, nickname }); onOpenChange(false); setPassword(''); setConfirmPassword(''); }}>Create account</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
