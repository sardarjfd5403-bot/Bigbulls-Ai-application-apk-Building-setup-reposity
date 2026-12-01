import { useEffect,useState } from 'react';
import { toast } from 'sonner';
import { Wallet as WalletIcon,ArrowDownLeft,ArrowUpRight } from 'lucide-react';
import { Card } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@project/components/ui/select';
import { cn } from '@project/components/lib/utils';
import { useTrading } from '../lib/store';
import { bigbullsBackend } from '../lib/bigbullsBackend';
import { money } from '../lib/symbols';
import { supabase } from '../lib/supabase';
type Ledger={id:string;entry_type:string;direction:string;amount:number;note:string;created_at:string;balance_after:number};
export default function WalletPage(){
 const t=useTrading();
 const real=t.state.accounts.filter(a=>a.type==='Real');
 const [balance,setBalance]=useState(0);
 const [ledger,setLedger]=useState<Ledger[]>([]);
 const [dir,setDir]=useState<'to'|'from'>('to');
 const [accountId,setAccountId]=useState('');
 const [amount,setAmount]=useState('');
 const [busy,setBusy]=useState(false);
 const [cardNumber,setCardNumber]=useState('');
 const [cardCvv,setCardCvv]=useState('');
 const [cardExpiry,setCardExpiry]=useState('');
 const [cardBusy,setCardBusy]=useState(false);
 const reload=async()=>{const [b,l]=await Promise.all([bigbullsBackend.walletBalance(),bigbullsBackend.walletLedger()]);setBalance(Number(b||0));setLedger(l as Ledger[]);};
 useEffect(()=>{reload().catch(e=>toast.error(e.message||'Wallet data unavailable'));},[]);
 useEffect(()=>{let alive=true;let channel:any=null;void supabase.auth.getUser().then(({data})=>{if(alive&&data.user)channel=bigbullsBackend.subscribeClientData(data.user.id,()=>{void reload().catch(e=>console.warn('Wallet refresh failed',e));});});return()=>{alive=false;if(channel)void supabase.removeChannel(channel);};},[]);
 useEffect(()=>{if(!accountId&&real[0])setAccountId(real[0].id);},[real,accountId]);
 const n=Number(amount);
 const account=real.find(a=>a.id===accountId);
 const max=dir==='to'?balance:Number(account?.balance||0);
 const invalid=!(n>0)||n>max||!account;
 const transfer=async()=>{if(invalid)return;setBusy(true);try{if(dir==='to')await bigbullsBackend.clientFundsTransfer({fromType:'wallet',toType:'account',toAccountId:accountId,amount:n,note:'Main Wallet to Real account'});else await bigbullsBackend.clientFundsTransfer({fromType:'account',fromAccountId:accountId,toType:'wallet',amount:n,note:'Real account to Main Wallet'});toast.success('Transfer completed by BIGBULLS server ledger.');setAmount('');await Promise.all([reload(),t.refresh()]);}catch(e:any){toast.error(e.message||'Transfer rejected by BIGBULLS controls');}finally{setBusy(false);}};
 const redeemCard=async()=>{
  if(!accountId||cardNumber.replace(/\D/g,'').length!==16||cardCvv.length!==3||!/^([0][1-9]|1[0-2])\/[0-9]{2}$/.test(cardExpiry)){toast.error('Enter the 16-digit card number, 3-digit CVV and MM/YY expiry.');return;}
  setCardBusy(true);
  try{
   const {data,error}=await supabase.rpc('redeem_topup_card',{p_card_number:cardNumber,p_cvv:cardCvv,p_expiry:cardExpiry,p_account_id:accountId});
   if(error)throw error;
   toast.success('$'+Number(data.amount_usd).toFixed(2)+' credited to Real account.');
   setCardNumber('');setCardCvv('');setCardExpiry('');
   await Promise.all([reload(),t.refresh()]);
  }catch(e:any){toast.error(e.message||'BIGBULLS card redemption failed.');}
  finally{setCardBusy(false);}
 };
 return <div>
  <h1 className="text-3xl font-extrabold tracking-tight">Wallet</h1>
  <p className="mt-1 text-sm text-muted-foreground">Live BIGBULLS main wallet and audited transfer ledger.</p>
  <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
   <div className="space-y-6">
    <Card className="relative overflow-hidden bg-primary p-6 text-primary-foreground"><WalletIcon className="absolute -right-4 -top-4 h-32 w-32 opacity-10"/><div className="text-sm font-semibold opacity-80">Main wallet balance</div><div className="num mt-2 text-4xl font-extrabold">{money(balance)}</div><div className="mt-1 text-xs opacity-70">USD · server confirmed</div></Card>
    <Card><div className="border-b px-5 py-3 font-bold">Wallet ledger</div>{ledger.length===0?<p className="p-8 text-center text-sm text-muted-foreground">No wallet activity yet.</p>:ledger.map(x=><div key={x.id} className="flex items-center gap-3 border-b px-5 py-3 last:border-0"><div className={cn('flex h-9 w-9 items-center justify-center rounded-full',x.direction==='credit'?'bg-emerald-50 text-emerald-700':'bg-destructive/10 text-destructive')}>{x.direction==='credit'?<ArrowDownLeft className="h-4 w-4"/>:<ArrowUpRight className="h-4 w-4"/>}</div><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{x.note||x.entry_type}</div><div className="text-xs text-muted-foreground">{new Date(x.created_at).toLocaleString()}</div></div><div className={cn('num font-bold',x.direction==='credit'?'text-emerald-700':'text-destructive')}>{x.direction==='credit'?'+':'-'}{money(Number(x.amount))}</div></div>)}</Card>
   </div>
   <div className="space-y-5">
    <Card className="h-fit space-y-4 p-5">
     <div className="grid grid-cols-2 rounded-lg bg-muted p-1"><button onClick={()=>setDir('to')} className={cn('rounded-md py-2 text-xs font-bold',dir==='to'?'bg-card shadow-sm':'text-muted-foreground')}>Wallet → Account</button><button onClick={()=>setDir('from')} className={cn('rounded-md py-2 text-xs font-bold',dir==='from'?'bg-card shadow-sm':'text-muted-foreground')}>Account → Wallet</button></div>
     {real.length===0?<p className="text-sm text-muted-foreground">No approved Real accounts available.</p>:<><label className="block text-xs font-semibold">Real trading account<Select value={accountId} onValueChange={setAccountId}><SelectTrigger className="mt-1"><SelectValue/></SelectTrigger><SelectContent>{real.map(a=><SelectItem key={a.id} value={a.id}>#{a.number} · {money(a.balance)}</SelectItem>)}</SelectContent></Select></label><label className="block text-xs font-semibold">Amount USD<Input className="num mt-1 h-11" type="number" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00"/><span className="mt-1 block text-xs text-muted-foreground">Available: {money(max)}</span></label><Button className="h-11 w-full font-bold" disabled={busy||invalid} onClick={transfer}>{busy?'Processing…':'Confirm transfer'}</Button><p className="text-xs text-muted-foreground">Transfers use server-side KYC, account ownership, available margin and idempotency checks. Admin approval is not bypassed.</p></>}
    </Card>
    <Card className="h-fit space-y-4 border-primary/20 p-5">
     <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-lg font-black text-white">B</div><div><div className="font-extrabold">BIGBULLS CREDIT CARD</div><div className="text-xs text-muted-foreground">One-time Real-account top-up</div></div></div>
     <p className="text-xs text-muted-foreground">Enter the private card details issued to you by BIGBULLS Admin. Any recipient can redeem a card once on their own approved Real USD account.</p>
     <label className="block text-xs font-semibold">Card number<Input className="num mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={23} value={cardNumber} onChange={e=>setCardNumber(e.target.value.replace(/[^0-9 ]/g,'').slice(0,23))} placeholder="16-digit card number"/></label>
     <div className="grid grid-cols-2 gap-3">
      <label className="block text-xs font-semibold">CVV<Input className="num mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={3} value={cardCvv} onChange={e=>setCardCvv(e.target.value.replace(/\D/g,'').slice(0,3))} placeholder="•••"/></label>
      <label className="block text-xs font-semibold">Expiry<Input className="num mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={5} value={cardExpiry} onChange={e=>{const d=e.target.value.replace(/\D/g,'').slice(0,4);setCardExpiry(d.length>2?d.slice(0,2)+'/'+d.slice(2):d);}} placeholder="MM/YY"/></label>
     </div>
     <Button className="h-11 w-full font-bold" disabled={cardBusy||!accountId||cardNumber.replace(/\D/g,'').length!==16||cardCvv.length!==3||cardExpiry.length!==5} onClick={redeemCard}>{cardBusy?'Verifying card…':'Redeem card to Real account'}</Button>
     <p className="text-xs text-muted-foreground">Credits your selected approved Real account immediately after secure verification. Demo accounts are not eligible.</p>
    </Card>
   </div>
  </div>
 </div>;
}
