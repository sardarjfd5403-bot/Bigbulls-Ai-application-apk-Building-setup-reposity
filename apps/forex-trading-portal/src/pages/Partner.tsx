import { useEffect,useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@project/components/ui/select';
import { useTrading } from '../lib/store';
import { bigbullsBackend } from '../lib/bigbullsBackend';
import { supabase } from '../lib/supabase';
import { money } from '../lib/symbols';

type Dashboard={application:any;wallet:any;ledger:any[];referrals:any[];commissions:any[];depositCommissions:any[]};
export default function Partner(){
 const trading=useTrading();
 const [data,setData]=useState<Dashboard|null>(null);
 const [loading,setLoading]=useState(true);
 const [type,setType]=useState('individual');
 const [business,setBusiness]=useState('');
 const [website,setWebsite]=useState('');
 const [audience,setAudience]=useState('');
 const [experience,setExperience]=useState('');
 const [accountId,setAccountId]=useState('');
 const [busy,setBusy]=useState(false);
 const [kycStatus,setKycStatus]=useState('loading');
 const [partnerLink,setPartnerLink]=useState('');
 const reload=async()=>{try{const [next,kyc]=await Promise.all([bigbullsBackend.partnerDashboard(),bigbullsBackend.kyc()]);setData(next);setKycStatus(kyc?.status||'not_submitted');}catch(e:any){toast.error(e.message||'Partner data unavailable');}finally{setLoading(false);}};
 useEffect(()=>{
  let alive=true;let channel:any=null;let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{if(alive)void reload();},180);};
  void reload();
  void supabase.auth.getUser().then(({data,error})=>{
   if(error||!data.user||!alive)return;
   channel=bigbullsBackend.subscribePartnerDashboard(data.user.id,refresh);
  });
  return()=>{alive=false;if(timer)clearTimeout(timer);if(channel)void supabase.removeChannel(channel);};
 },[]);
 const apply=async()=>{setBusy(true);try{await bigbullsBackend.applyPartner({partner_type:type,business_name:business,website_or_social:website,audience_size:audience,experience});toast.success('IB application submitted for admin review.');await reload();}catch(e:any){toast.error(e.message||'IB application failed');}finally{setBusy(false);}};
 const transfer=async()=>{const amount=Number(data?.wallet?.available_balance||0);if(!accountId||amount<=0)return;setBusy(true);try{await bigbullsBackend.partnerTransferToRealAccount(accountId,amount);toast.success('Partner funds transferred to your Real account.');await reload();await trading.refresh();}catch(e:any){toast.error(e.message||'Partner transfer rejected');}finally{setBusy(false);}};
 const app=data?.application;const wallet=data?.wallet;const approved=app?.status==='approved';
 const referralLink=app?.referral_code?`https://bigbullsglobalmarket.is-an.ai/auth.html?mode=signup&ref=${encodeURIComponent(app.referral_code)}`:'';
 const pendingDepositCommission=(data?.depositCommissions||[]).filter(x=>x.status==='pending_pool').reduce((n,x)=>n+Number(x.commission_amount_usd||0),0);
 return <div><h1 className="text-3xl font-extrabold tracking-tight">Partner (IB)</h1><p className="mt-1 text-sm text-muted-foreground">Live application status, referral records and commission ledger from BIGBULLS.</p>
 {loading&&!data&&<Card className="mt-5 p-6 text-sm text-muted-foreground">Loading your live IB dashboard…</Card>}
 {!loading&&!app&&<Card className="mt-5 max-w-2xl space-y-3 p-5"><h2 className="text-xl font-bold">IB Partner access</h2>{kycStatus==='approved'?<p className="text-sm text-muted-foreground">Your KYC is approved. Your IB profile and referral link are being activated automatically. Refresh this page in a moment.</p>:<p className="text-sm text-muted-foreground">Complete your identity verification and submit your KYC documents. Once an administrator approves your KYC, your IB Partner profile, referral code and personal link will be generated automatically. No separate IB application or approval is required.</p>}</Card>}
 {app&&<><Card className="mt-5 p-5"><div className="flex flex-wrap justify-between gap-3"><div><b>Application status</b><div className="mt-1 text-sm capitalize">{app.status}</div></div><div><b>Partner tier</b><div className="mt-1 text-sm">{app.tier||'Pending assignment'}</div></div></div>{app.referral_code&&<div className="mt-4 space-y-3"><div><div className="text-xs font-semibold">Your referral code</div><div className="mt-1 flex gap-2"><code className="rounded bg-muted px-3 py-2">{app.referral_code}</code><Button size="sm" variant="outline" onClick={()=>{void navigator.clipboard.writeText(app.referral_code);toast.success('Referral code copied');}}>Copy code</Button></div></div><div><div className="text-xs font-semibold">Your personal IB referral link</div><div className="mt-1 break-all rounded-lg bg-muted p-3 text-sm">{referralLink}</div><Button size="sm" onClick={()=>{void navigator.clipboard.writeText(referralLink);toast.success('Partner link copied');}}>Copy partner link</Button></div></div>}{app.admin_note&&<p className="mt-3 text-sm text-muted-foreground">Admin note: {app.admin_note}</p>}</Card>
 {approved&&<><div className="mt-4 grid gap-4 sm:grid-cols-4"><Kpi label="Available balance" value={money(Number(wallet?.available_balance||0))}/><Kpi label="Total earned" value={money(Number(wallet?.total_earned||0))}/><Kpi label="Total paid" value={money(Number(wallet?.total_paid||0))}/><Kpi label="Pending pool commission" value={money(pendingDepositCommission)}/></div><Card className="mt-4 space-y-3 p-5"><b>Transfer commission to Real account</b><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Select Real account"/></SelectTrigger><SelectContent>{trading.state.accounts.filter(a=>a.type==='Real').map(a=><SelectItem key={a.id} value={a.id}>#{a.number} · {money(a.balance)}</SelectItem>)}</SelectContent></Select><Button disabled={busy||!accountId||Number(wallet?.available_balance||0)<=0} onClick={transfer}>Transfer available commission</Button></Card>
 <Card className="mt-4"><div className="border-b p-4 font-bold">Deposit referral commissions · 10%</div>{(data?.depositCommissions||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No deposit commissions yet.</p>:data!.depositCommissions.map(x=><div key={x.id} className="flex flex-wrap justify-between gap-3 border-b p-4 text-sm"><div><b>Referred client deposit</b><div className="text-xs text-muted-foreground">Deposit {money(Number(x.deposit_amount_usd||0))} · {Number(x.commission_rate||10)}% · Client {String(x.referred_user_id).slice(0,8)}…</div><div className="text-xs text-muted-foreground">{x.status==='paid'?'Credited to IB wallet':'Pending — liquidity pool funding required'} · {new Date(x.created_at).toLocaleString()}</div></div><b>{money(Number(x.commission_amount_usd||0))}</b></div>)}</Card>
 <Card className="mt-4"><div className="border-b p-4 font-bold">Trading commission ledger</div>{(data?.commissions||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No trading commission entries yet.</p>:data!.commissions.map(x=><div key={x.id} className="flex justify-between gap-3 border-b p-4 text-sm"><div><b>{x.symbol||'Trading commission'}</b><div className="text-xs text-muted-foreground">{x.masked_account||''} · {x.status} · {x.verified_lots} lots</div></div><b>{money(Number(x.commission_usd||0))}</b></div>)}</Card>
 <Card className="mt-4"><div className="border-b p-4 font-bold">Referred clients</div>{(data?.referrals||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No referrals yet.</p>:data!.referrals.map(x=><div key={x.id} className="flex justify-between border-b p-4 text-sm"><span>Client {String(x.referred_user_id).slice(0,8)}…</span><span className="text-muted-foreground">{new Date(x.created_at).toLocaleDateString()}</span></div>)}</Card></>}
 </>}
 </div>;
}
function Kpi({label,value}:{label:string;value:string}){return <Card className="p-5"><div className="text-xs text-muted-foreground">{label}</div><div className="num mt-2 text-2xl font-extrabold">{value}</div></Card>}
