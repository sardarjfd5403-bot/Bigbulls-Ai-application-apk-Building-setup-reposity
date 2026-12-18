import { useEffect,useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@project/components/ui/select';
import { useTrading } from '../lib/store';
import { bigbullsBackend } from '../lib/bigbullsBackend';
import { supabase } from '../lib/supabase';
import { money } from '../lib/symbols';

type Dashboard={application:any;wallet:any;ledger:any[];referrals:any[];commissions:any[];depositCommissions:any[];network:any[];networkClients:any[];networkSummary:any;canRecruitSubIBs:boolean;snapshot:any};
export default function Partner(){
 const trading=useTrading();
 const [data,setData]=useState<Dashboard|null>(null);
 const [loading,setLoading]=useState(true);
 const [accountId,setAccountId]=useState('');
 const [busy,setBusy]=useState(false);
 const [promoting,setPromoting]=useState('');
 const [kycStatus,setKycStatus]=useState('loading');
 const reload=async()=>{try{const [next,kyc]=await Promise.all([bigbullsBackend.partnerDashboard(),bigbullsBackend.kyc()]);setData(next);setKycStatus(kyc?.status||'not_submitted');}catch(e:any){toast.error(e.message||'Partner data unavailable');}finally{setLoading(false);}};
 useEffect(()=>{
  let alive=true;let channel:any=null;let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{if(timer)clearTimeout(timer);timer=setTimeout(()=>{if(alive)void reload();},180);};
  void reload();
  void supabase.auth.getUser().then(({data,error})=>{if(error||!data.user||!alive)return;channel=bigbullsBackend.subscribePartnerDashboard(data.user.id,refresh);});
  return()=>{alive=false;if(timer)clearTimeout(timer);if(channel)void supabase.removeChannel(channel);};
 },[]);
 const transfer=async()=>{const amount=Number(data?.wallet?.available_balance||0);if(!accountId||amount<=0)return;setBusy(true);try{await bigbullsBackend.partnerTransferToRealAccount(accountId,amount);toast.success('Partner funds transferred to your Real account.');await reload();await trading.refresh();}catch(e:any){toast.error(e.message||'Partner transfer rejected');}finally{setBusy(false);}};
 const promote=async(userId:string)=>{setPromoting(userId);try{const result=await bigbullsBackend.partnerPromoteSubIb(userId);toast.success(result?.message||'Sub-IB activated');await reload();}catch(e:any){toast.error(e.message||'Sub-IB activation failed');}finally{setPromoting('');}};
 const app=data?.application;const wallet=data?.wallet;const approved=app?.status==='approved';const role=app?.ib_role||'normal';
 const referralLink=app?.referral_code?'https://bigbullsglobalmarket.is-an.ai/auth.html?mode=signup&ref='+encodeURIComponent(app.referral_code):'';
 const pendingDepositCommission=(data?.depositCommissions||[]).filter(x=>x.status==='pending_pool').reduce((n,x)=>n+Number(x.commission_amount_usd||0),0);
 const summary=data?.networkSummary||{};
 return <div>
  <h1 className="text-3xl font-extrabold tracking-tight">IB Partner Dashboard</h1>
  <p className="mt-1 text-sm text-muted-foreground">Live referral, deposit, trading-volume and commission tracking across BIGBULLS Website and Android.</p>
  {loading&&!data&&<Card className="mt-5 p-6 text-sm text-muted-foreground">Loading your live IB dashboard…</Card>}
  {!loading&&!app&&<Card className="mt-5 max-w-2xl space-y-3 p-5"><h2 className="text-xl font-bold">IB Partner access</h2>{kycStatus==='approved'?<p className="text-sm text-muted-foreground">Your KYC is approved. Your IB profile and referral link are being activated automatically. Refresh this page in a moment.</p>:<p className="text-sm text-muted-foreground">Complete identity verification. Once KYC is approved, your IB profile and referral code will be activated automatically.</p>}</Card>}
  {app&&<>
   <Card className="mt-5 p-5"><div className="flex flex-wrap justify-between gap-3"><div><b>IB account type</b><div className="mt-1 text-sm font-bold capitalize">{role==='master'?'Master IB':role==='sub'?'Sub-IB':'Normal IB'}</div><div className="mt-1 text-xs text-muted-foreground">Status: {app.status} · Tier: {app.tier||'Pending assignment'}</div></div><div className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-bold text-primary">{role==='master'?'4-level network enabled':role==='sub'?'Sub-IB network enabled':'Direct client referrals'}</div></div>
    {app.referral_code&&<div className="mt-4 space-y-3"><div><div className="text-xs font-semibold">Your referral code</div><div className="mt-1 flex flex-wrap gap-2"><code className="rounded bg-muted px-3 py-2">{app.referral_code}</code><Button size="sm" variant="outline" onClick={()=>{void navigator.clipboard.writeText(app.referral_code);toast.success('Referral code copied');}}>Copy code</Button></div></div><div><div className="text-xs font-semibold">Your personal IB referral link</div><div className="mt-1 break-all rounded-lg bg-muted p-3 text-sm">{referralLink}</div><Button size="sm" onClick={()=>{void navigator.clipboard.writeText(referralLink);toast.success('Partner link copied');}}>Copy partner link</Button></div></div>}
    {app.admin_note&&<p className="mt-3 text-sm text-muted-foreground">Admin note: {app.admin_note}</p>}
   </Card>
   {approved&&<>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Kpi label="Available IB wallet" value={money(Number(wallet?.available_balance||0))}/><Kpi label="Total earned" value={money(Number(wallet?.total_earned||0))}/><Kpi label="Direct referrals" value={String(data?.snapshot?.metrics?.total_referred||data?.referrals?.length||0)}/><Kpi label="Total traded lots" value={Number(data?.snapshot?.metrics?.total_lots||0).toFixed(2)}/></div>
    {(role==='master'||role==='sub')&&<Card className="mt-4 p-5">
     <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-extrabold">IB Network Performance</h2><p className="text-xs text-muted-foreground">Approved Sub-IBs and their direct client activity · live backend totals</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">LEVEL 1–4</span></div>
     <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><Kpi label="Sub-IBs" value={String(summary.sub_ib_count||0)}/><Kpi label="Network clients" value={String(summary.client_count||0)}/><Kpi label="Network deposits" value={money(Number(summary.deposits_usd||0))}/><Kpi label="Network REAL lots" value={Number(summary.trading_lots||0).toFixed(2)}/><Kpi label="Your network commission" value={money(Number(summary.commission_usd||0))}/></div>
     {Number(summary.pending_commission_usd||0)>0&&<p className="mt-3 text-xs text-muted-foreground">Pending deposit commission awaiting liquidity-pool funding: {money(Number(summary.pending_commission_usd||0))}</p>}
     <div className="mt-5 space-y-3"><h3 className="font-bold">Sub-IB hierarchy</h3>
      {(data?.network||[]).length===0?<p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">No Sub-IBs in your network yet. Promote an approved direct referral below to start your hierarchy.</p>:
       data!.network.map((x,i)=><div key={x.ib_ref||i} className="rounded-xl border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><span className="text-[10px] font-bold uppercase text-primary">Level {x.level} · {x.ib_ref}</span><div className="font-bold">{x.masked_email}</div><div className="text-xs text-muted-foreground">Parent: {x.parent_ib_ref} · {x.child_ib_count||0} sub-IBs below</div></div><div className="text-right"><div className="text-xs text-muted-foreground">Your commission</div><div className="num text-lg font-extrabold">{money(Number(x.my_commission_usd||0))}</div></div></div><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><Mini label="Clients" value={String(x.clients||0)}/><Mini label="Deposits" value={money(Number(x.deposits_usd||0))}/><Mini label="REAL lots" value={Number(x.trading_lots||0).toFixed(2)}/><Mini label="Your commission" value={money(Number(x.my_commission_usd||0))}/></div></div>)}
     </div>
     <div className="mt-5 space-y-3"><h3 className="font-bold">Sub-IB client activity</h3>
      {(data?.networkClients||[]).length===0?<p className="text-sm text-muted-foreground">Client deposit and trading activity will appear here when your Sub-IB network receives clients.</p>:
       <div className="space-y-2">{data!.networkClients.map((x,i)=><div key={i} className="grid gap-2 rounded-lg border p-3 text-sm sm:grid-cols-5"><div><b>{x.client_ref}</b><div className="text-xs text-muted-foreground">Referred by {x.ib_ref}</div></div><div><span className="text-xs text-muted-foreground">Level</span><div className="font-semibold">{x.level}</div></div><div><span className="text-xs text-muted-foreground">Deposits</span><div className="font-semibold">{money(Number(x.deposits_usd||0))}</div></div><div><span className="text-xs text-muted-foreground">REAL lots</span><div className="font-semibold">{Number(x.trading_lots||0).toFixed(2)}</div></div><div><span className="text-xs text-muted-foreground">Your commission</span><div className="font-semibold">{money(Number(x.my_commission_usd||0))}</div></div></div>)}</div>}
     </div>
    </Card>}
    <Card className="mt-4 p-5"><h2 className="font-bold">Direct referrals & Sub-IB recruitment</h2><p className="mt-1 text-xs text-muted-foreground">{data?.canRecruitSubIBs?'Promote an approved direct referral to Sub-IB. Recruitment is limited to four levels under the Master IB.':'Normal IB accounts can refer clients directly. A Master IB or Sub-IB role is required to recruit Sub-IBs.'}</p>
     {(data?.referrals||[]).length===0?<p className="mt-4 text-sm text-muted-foreground">No referrals yet.</p>:
      <div className="mt-3 space-y-2">{data!.referrals.map((x,i)=><div key={x.user_id||i} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"><div><b>{x.masked_email||'Client'}</b><div className="text-xs text-muted-foreground">Joined {x.joined_at?new Date(x.joined_at).toLocaleDateString():'—'} · {x.active?'Active Real client':'No approved Real account'} · {x.ib_role==='sub'?'Sub-IB':x.ib_role==='master'?'Master IB':'Client / Normal IB'}</div><div className="text-xs text-muted-foreground">Deposit {money(Number(x.deposit_usd||0))} · {Number(x.total_lots||0).toFixed(2)} lots · Your earned {money(Number(x.commission_usd||0))}</div></div>{x.can_promote_sub_ib&&<Button size="sm" disabled={promoting===x.user_id} onClick={()=>void promote(x.user_id)}>{promoting===x.user_id?'Activating…':'Promote to Sub-IB'}</Button>}</div>)}</div>}
    </Card>
    <Card className="mt-4 space-y-3 p-5"><b>Transfer commission to Real account</b><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Select Real account"/></SelectTrigger><SelectContent>{trading.state.accounts.filter(a=>a.type==='Real').map(a=><SelectItem key={a.id} value={a.id}>#{a.number} · {money(a.balance)}</SelectItem>)}</SelectContent></Select><Button disabled={busy||!accountId||Number(wallet?.available_balance||0)<=0} onClick={transfer}>Transfer available commission</Button></Card>
    <Card className="mt-4"><div className="border-b p-4 font-bold">Deposit referral commissions · multi-level</div>{(data?.depositCommissions||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No deposit commissions yet.</p>:data!.depositCommissions.map(x=><div key={x.id} className="flex flex-wrap justify-between gap-3 border-b p-4 text-sm"><div><b>Referred client deposit</b><div className="text-xs text-muted-foreground">Deposit {money(Number(x.deposit_amount_usd||0))} · {Number(x.commission_rate||0)}% · Level {x.referral_level||1} · Client {String(x.referred_user_id).slice(0,8)}…</div><div className="text-xs text-muted-foreground">{x.status==='paid'?'Credited to IB wallet':'Pending — liquidity pool funding required'} · {new Date(x.created_at).toLocaleString()}</div></div><b>{money(Number(x.commission_amount_usd||0))}</b></div>)}</Card>
    <Card className="mt-4"><div className="border-b p-4 font-bold">Trading commission ledger · REAL B-Book closes</div>{(data?.commissions||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No trading commission entries yet.</p>:data!.commissions.map(x=><div key={x.id} className="flex justify-between gap-3 border-b p-4 text-sm"><div><b>{x.symbol||'Trading commission'}</b><div className="text-xs text-muted-foreground">{x.masked_account||''} · {x.status} · {x.verified_lots} lots · {String(x.entry_source||'').replaceAll('_',' ')}</div></div><b>{money(Number(x.commission_usd||0))}</b></div>)}</Card>
    <Card className="mt-4"><div className="border-b p-4 font-bold">IB wallet activity</div>{(data?.ledger||[]).length===0?<p className="p-6 text-sm text-muted-foreground">No wallet activity yet.</p>:data!.ledger.map(x=><div key={x.id} className="flex justify-between gap-3 border-b p-4 text-sm"><div><b>{String(x.entry_type||'IB activity').replaceAll('_',' ')}</b><div className="text-xs text-muted-foreground">{x.note||''} · {new Date(x.created_at).toLocaleString()}</div></div><b>{x.direction==='debit'?'-':'+'}{money(Number(x.amount||0))}</b></div>)}</Card>
   </>}
  </>}
 </div>;
}
function Kpi({label,value}:{label:string;value:string}){return <Card className="p-4"><div className="text-xs text-muted-foreground">{label}</div><div className="num mt-2 text-xl font-extrabold">{value}</div></Card>}
function Mini({label,value}:{label:string;value:string}){return <div className="rounded-lg bg-muted/40 p-2"><div className="text-[10px] text-muted-foreground">{label}</div><div className="mt-1 text-sm font-bold">{value}</div></div>}
