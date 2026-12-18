import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { bigbullsBackend } from '../lib/bigbullsBackend';
import { supabase } from '../lib/supabase';
import { useTrading } from '../lib/store';

type PayWallet={id:string;asset:string;network:string;label:string|null;address:string;active:boolean};
type DepositMethod={id:string;method_key:string;display_name:string;method_type:'crypto'|'fiat';crypto_wallet_id:string|null;asset:string;network:string;destination_details:string;account_title:string|null;account_number:string|null;logo_url:string|null;instructions:string|null;min_amount_usd:number;max_amount_usd:number|null;active_app:boolean;sort_order:number};
type PayTxn={id:string;kind:string;asset:string;network:string;amount_usd:number;amount_crypto:number;status:string;created_at:string;admin_note?:string|null;rejection_reason?:string|null};

export default function Funds({mode}:{mode:'Deposit'|'Withdrawal'}){
 const trading=useTrading();
 const [wallets,setWallets]=useState<PayWallet[]>([]);
 const [methods,setMethods]=useState<DepositMethod[]>([]);
 const [txns,setTxns]=useState<PayTxn[]>([]);
 const [kyc,setKyc]=useState<any>(null);
 const [kycLoading,setKycLoading]=useState(true);
 const [walletId,setWalletId]=useState('');
 const [accountId,setAccountId]=useState('');
 const [usd,setUsd]=useState('');
 const [crypto,setCrypto]=useState('');
 const [txid,setTxid]=useState('');
 const [destination,setDestination]=useState('');
 const [otp,setOtp]=useState('');
 const [otpTxn,setOtpTxn]=useState('');
 const [proof,setProof]=useState<File|null>(null);
 const [busy,setBusy]=useState(false);
 const [depositStep,setDepositStep]=useState<'choose'|'card'|'crypto-list'|'local-list'|'crypto-form'>('choose');
 const [withdrawMethodStep,setWithdrawMethodStep]=useState(true);
 const [cardNumber,setCardNumber]=useState('');
 const [cardCvv,setCardCvv]=useState('');
 const [cardExpiry,setCardExpiry]=useState('');
 const [cardBusy,setCardBusy]=useState(false);
 const selectedWallet=wallets.find(w=>w.id===walletId);
 const selectedMethod=methods.find(m=>m.id===walletId);
 const real=trading.state.accounts.filter(a=>a.type==='Real');
 const selected=mode==='Deposit'?selectedMethod:selectedWallet;

 const reload=async()=>{
  const [paymentOptions,history,verification]=await Promise.all([
   mode==='Deposit'?bigbullsBackend.depositMethodSettings():bigbullsBackend.cryptoWallets(),
   bigbullsBackend.walletTransactions(),
   bigbullsBackend.kyc()
  ]);
  if(mode==='Deposit'){
   setMethods((paymentOptions as DepositMethod[]).filter(m=>m.method_type==='crypto'||m.method_type==='fiat'));
   if(!walletId&&(paymentOptions as DepositMethod[])[0])setWalletId((paymentOptions as DepositMethod[])[0].id);
  }else{
   setWallets(paymentOptions as PayWallet[]);
   if(!walletId&&(paymentOptions as PayWallet[])[0])setWalletId((paymentOptions as PayWallet[])[0].id);
  }
  setTxns(history as PayTxn[]);
  setKyc(verification);
  setKycLoading(false);
 };
 useEffect(()=>{reload().catch(e=>toast.error(e.message||'Payment data could not be loaded'));},[mode]);
 useEffect(()=>{let alive=true;let channel:any=null;void supabase.auth.getUser().then(({data})=>{if(alive&&data.user)channel=bigbullsBackend.subscribeClientData(data.user.id,()=>{void reload().catch(e=>console.warn('Payment refresh failed',e));});});return()=>{alive=false;if(channel)void supabase.removeChannel(channel);};},[]);
 useEffect(()=>{if(!accountId&&real[0])setAccountId(real[0].id);},[accountId,real]);

 const redeemCard=async()=>{
  const digits=cardNumber.replace(/\D/g,'');
  if(!accountId||digits.length!==16||cardCvv.length!==3||! /^(0[1-9]|1[0-2])\/[0-9]{2}$/.test(cardExpiry)){toast.error('Enter valid card details and select your Real USD account.');return;}
  setCardBusy(true);
  try{
   const {data,error}=await supabase.rpc('redeem_topup_card',{p_card_number:digits,p_cvv:cardCvv,p_expiry:cardExpiry,p_account_id:accountId});
   if(error)throw error;
   if(data?.success!==true)throw new Error('Card redemption was not confirmed.');
   toast.success('Top-up successful: $'+Number(data.amount_usd).toFixed(2)+' credited to account.');
   setCardNumber('');setCardCvv('');setCardExpiry('');setDepositStep('choose');
   await trading.refresh();
  }catch(e:any){const msg=String(e?.message||'').toLowerCase();toast.error(msg.includes('invalid')||msg.includes('expired')||msg.includes('already redeemed')?'Invalid card details.':'Card redemption failed. Please try again.');}
  finally{setCardBusy(false);}
 };

 const submit=async()=>{
  const usdValue=Number(usd);
  if(!selected||!accountId||!Number.isFinite(usdValue)||usdValue<(mode==='Withdrawal'?0.01:0.01)){toast.error('Select Crypto, a Real account, and enter a valid USD amount.');return;}
  if(mode==='Withdrawal'&&usdValue>Number(real.find(a=>a.id===accountId)?.balance||0)){toast.error('Withdrawal amount cannot exceed your available Real account balance.');return;}
  if(selectedMethod&&usdValue<Number(selectedMethod.min_amount_usd)){toast.error('Minimum deposit is $'+Number(selectedMethod.min_amount_usd).toFixed(2)+'.');return;}
  if(selectedMethod&&selectedMethod.max_amount_usd!==null&&usdValue>Number(selectedMethod.max_amount_usd)){toast.error('Maximum deposit is $'+Number(selectedMethod.max_amount_usd).toFixed(2)+'.');return;}
  const isCrypto=mode==='Withdrawal'||(selected as DepositMethod).method_type==='crypto';
  if(mode==='Deposit'&&isCrypto&&(!(Number(crypto)>0)||txid.trim().length<=10)){toast.error('Enter the crypto amount and a valid blockchain TXID.');return;}
  if(mode==='Withdrawal'&&(!Number.isFinite(Number(crypto))||Number(crypto)<=0||destination.trim().length<=10)){toast.error('Enter a valid crypto amount and destination address.');return;}
  if(mode==='Deposit'&&!isCrypto&&!(Number(crypto)>0)){toast.error('Enter the amount paid in the payment currency.');return;}
  if(mode==='Deposit'&&!isCrypto&&!proof){toast.error('Attach your transfer receipt or payment screenshot.');return;}
  if(mode==='Deposit'&&isCrypto&&proof&&proof.size<100*1024){toast.error('Payment proof must be at least 100 KB.');return;}
  setBusy(true);
  try{
   let proofPath:string|undefined;
   if(mode==='Deposit'&&proof)proofPath=await bigbullsBackend.uploadPaymentProof(proof);
   const method=selected as DepositMethod;
   const wallet=selected as PayWallet;
   const asset=mode==='Deposit'?method.asset:wallet.asset;
   const network=mode==='Deposit'?method.network:wallet.network;
   const address=mode==='Deposit'
     ?(method.method_type==='crypto'?method.destination_details:([method.account_title,method.account_number,method.destination_details].filter(Boolean).join(' · ')))
     :destination.trim();
   const cryptoAmount=mode==='Withdrawal'||(mode==='Deposit'&&isCrypto)?Number(crypto):Number(crypto||usd);
   const payload:any={account_id:accountId,kind:mode.toLowerCase(),asset,network,destination_address:mode==='Deposit'?address:destination.trim(),amount_crypto:cryptoAmount,amount_usd:usdValue};
   if(mode==='Deposit'){
    if(isCrypto)payload.tx_hash=txid.trim();
    else payload.tx_hash=String(txid||'').trim()||null;
    if(proofPath)payload.proof_path=proofPath;
   }
   const created=await bigbullsBackend.submitWalletTransaction(payload);
   if(mode==='Withdrawal'){setOtpTxn(created.id);setOtp('');try{await bigbullsBackend.requestWithdrawalOtp(created.id);toast.success('Withdrawal request saved. Email OTP sent to your registered email.');}catch(otpError:any){toast.error((otpError?.message||'OTP email could not be sent')+'. Your request is saved but cannot be approved until OTP is verified. Use Resend OTP below.');}}
   else toast.success('Deposit request sent for admin review.');
   setUsd('');setCrypto('');setTxid('');setDestination('');setProof(null);await reload();
  }catch(e:any){toast.error(e.message||'Payment request failed');}
  finally{setBusy(false);}
 };
 const sendOtp=async()=>{if(!otpTxn)return;setBusy(true);try{await bigbullsBackend.requestWithdrawalOtp(otpTxn);toast.success('Email OTP sent.');}catch(e:any){toast.error((e?.message||'OTP email could not be sent')+'. Your withdrawal request is already saved; retry OTP below.');}finally{setBusy(false);}};
 const verify=async()=>{if(!/^\d{6}$/.test(otp)){toast.error('Enter the 6-digit OTP.');return;}setBusy(true);try{await bigbullsBackend.verifyWithdrawalOtp(otpTxn,otp);setOtpTxn('');setOtp('');toast.success('OTP verified; withdrawal awaits back-office approval.');await reload();}catch(e:any){toast.error(e.message||'OTP verification failed');}finally{setBusy(false);}};
 const cryptoMode=mode==='Withdrawal'||(selectedMethod?.method_type==='crypto');
 const destinationText=selectedMethod?.method_type==='crypto'
  ? selectedMethod.destination_details
  : [selectedMethod?.account_title,selectedMethod?.account_number,selectedMethod?.destination_details].filter(Boolean).join(' · ');

 return <div className={mode==='Withdrawal'?'fixed inset-0 z-[1050] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3':''}><div className={mode==='Withdrawal'?'w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 shadow-2xl':''}>{mode==='Withdrawal'&&withdrawMethodStep&&<div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4"><div className="w-full max-w-md rounded-2xl bg-white p-5 text-slate-900 shadow-2xl"><div className="mb-4"><div className="text-xl font-extrabold">Withdraw from BIGBULLS</div><p className="mt-1 text-xs text-slate-500">Choose your withdrawal method</p></div><button type="button" onClick={()=>setWithdrawMethodStep(false)} className="mb-3 flex w-full items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-left"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#0066FF] text-xl font-black text-white">₿</span><span className="flex-1"><b className="block">Crypto withdrawal</b><small className="text-slate-500">Available · Admin-configured networks</small></span><span className="font-bold text-[#0066FF]">›</span></button>{['Local Bank Transfer','Easypaisa / JazzCash','Skrill / PayPal'].map(x=><div key={x} className="mb-2 flex items-center gap-3 rounded-xl border bg-slate-50 p-4 opacity-70"><span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-200 text-lg">⌁</span><span className="flex-1"><b className="block text-sm">{x}</b><small className="text-slate-500">Coming Soon</small></span><span className="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600">SOON</span></div>)}<p className="mt-3 text-center text-[11px] text-slate-500">Only active crypto wallet data is connected at this time.</p></div></div>}{mode==='Deposit'&&depositStep!=='crypto-form'&&<div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/60 p-4"><div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-slate-900 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div><div className="text-lg font-extrabold">Deposit to Real Account</div><p className="text-xs text-slate-500">Choose your deposit method</p></div><button type="button" className="rounded-full px-3 py-1 text-sm text-slate-500" onClick={()=>{if(depositStep==='choose')window.history.back();else setDepositStep('choose');}}>✕</button></div>
{depositStep==='choose'&&<div className="space-y-3"><button type="button" onClick={()=>setDepositStep('card')} className="flex w-full items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-left"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#0066FF] text-xl font-black text-white">B</span><span><b className="block">BIGBULLS Card Top-up</b><small className="text-slate-500">Redeem your one-time credit card</small></span></button><button type="button" onClick={()=>setDepositStep('crypto-list')} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left"><span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-900 text-xl text-white">₿</span><span><b className="block">Crypto Deposit</b><small className="text-slate-500">Choose an active coin and network</small></span></button><button type="button" onClick={()=>setDepositStep('local-list')} className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left"><span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-xl text-[#0066FF]">🏦</span><span><b className="block">Local Banks, Wallets & Wire Transfer</b><small className="text-slate-500">Pakistan payments and international wallets</small></span></button></div>}
{depositStep==='local-list'&&<div className="space-y-2"><button type="button" onClick={()=>setDepositStep('choose')} className="mb-2 text-sm font-semibold text-[#0066FF]">← Back</button><div className="text-xs font-bold uppercase tracking-wide text-slate-500">Wallets & international</div>{[{name:'Easypaisa',domain:'easypaisa.com.pk'},{name:'JazzCash',domain:'jazzcash.com.pk'},{name:'Skrill',domain:'skrill.com'},{name:'PayPal',domain:'paypal.com'}].map(x=>{const m=methods.find(v=>v.method_type==='fiat'&&v.display_name.toLowerCase()===x.name.toLowerCase());const ready=!!(m&&(m.account_number||m.destination_details));return <button key={x.name} type="button" disabled={!ready} onClick={()=>{if(m){setWalletId(m.id);setDepositStep('crypto-form');}}} className={'flex w-full items-center gap-3 rounded-xl border p-3 text-left '+(ready?'hover:border-blue-400':'cursor-not-allowed bg-slate-50 opacity-60')}><img src={'https://www.google.com/s2/favicons?domain='+encodeURIComponent(x.domain)+'&sz=128'} alt={x.name+' logo'} className="h-10 w-10 rounded-lg bg-white object-contain p-1" onError={e=>{const img=e.currentTarget as HTMLImageElement;if(!img.dataset.fallback){img.dataset.fallback='1';img.src='/icons/payment-method-fallback.png';}else{img.style.display='none';}}}/><span className="flex-1"><b className="block">{x.name}</b><small className="text-slate-500">{ready?'Available':'Coming Soon'}</small></span></button>})}<div className="mt-3 text-xs font-bold uppercase tracking-wide text-slate-500">Pakistani local banks</div>{[{name:'HBL',domain:'hbl.com'},{name:'UBL',domain:'ubldigital.com'},{name:'Meezan Bank',domain:'meezanbank.com'},{name:'MCB Bank',domain:'mcb.com.pk'},{name:'Allied Bank',domain:'abl.com'},{name:'Bank Alfalah',domain:'bankalfalah.com'},{name:'Faysal Bank',domain:'faysalbank.com'},{name:'Askari Bank',domain:'askaribank.com'},{name:'Bank AL Habib',domain:'bankalhabib.com'},{name:'National Bank of Pakistan',domain:'nbp.com.pk'},{name:'Standard Chartered Pakistan',domain:'sc.com/pk'},{name:'JS Bank',domain:'jsbl.com'},{name:'Soneri Bank',domain:'soneribank.com'},{name:'Dubai Islamic Bank Pakistan',domain:'dibpak.com'}].map(x=><div key={x.name} className="flex items-center gap-3 rounded-xl border bg-slate-50 p-3 opacity-60"><img src={'https://www.google.com/s2/favicons?domain='+encodeURIComponent(x.domain)+'&sz=128'} alt={x.name+' logo'} className="h-9 w-9 rounded-lg bg-white object-contain p-1" onError={e=>{const img=e.currentTarget as HTMLImageElement;if(!img.dataset.fallback){img.dataset.fallback='1';img.src='/icons/payment-method-fallback.png';}else{img.style.display='none';}}}/><span className="flex-1 text-sm font-semibold">{x.name}</span><small className="text-slate-500">Coming Soon</small></div>)}</div>}
{depositStep==='crypto-list'&&<div className="space-y-2"><button type="button" onClick={()=>setDepositStep('choose')} className="mb-2 text-sm font-semibold text-[#0066FF]">← Back</button>{methods.length===0?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No active crypto deposit methods are available. Please contact BIGBULLS support.</p>:methods.filter(m=>m.method_type==='crypto').map(m=><button key={m.id} type="button" onClick={()=>{setWalletId(m.id);setDepositStep('crypto-form');}} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:border-blue-400"><img src={m.logo_url||'/icons/payment-method-fallback.png'} alt="" className="h-10 w-10 rounded-lg object-contain" onError={e=>{(e.currentTarget as HTMLImageElement).style.visibility='hidden';}}/><span className="min-w-0 flex-1"><b className="block">{m.display_name}</b><small className="text-slate-500">{m.asset} · {m.network}</small></span><span className="text-[#0066FF]">›</span></button>)}</div>}
{depositStep==='card'&&<div className="space-y-3"><button type="button" onClick={()=>setDepositStep('choose')} className="mb-1 text-sm font-semibold text-[#0066FF]">← Back to methods</button><div className="flex items-center gap-3 rounded-xl bg-blue-50 p-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-[#0066FF] text-lg font-black text-white">B</span><div><b>BIGBULLS CREDIT CARD</b><p className="text-xs text-slate-500">One-time Real account top-up</p></div></div><label className="block text-xs font-semibold">Real account<Select value={accountId} onValueChange={setAccountId}><SelectTrigger className="mt-1"><SelectValue placeholder="Select Real account"/></SelectTrigger><SelectContent>{real.map(a=><SelectItem key={a.id} value={a.id}>Account #{a.number}</SelectItem>)}</SelectContent></Select></label><label className="block text-xs font-semibold">Card number<Input className="mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={23} value={cardNumber} onChange={e=>setCardNumber(e.target.value.replace(/[^0-9 ]/g,'').slice(0,23))} placeholder="16-digit card number"/></label><div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold">CVV<Input className="mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={3} value={cardCvv} onChange={e=>setCardCvv(e.target.value.replace(/\D/g,'').slice(0,3))} placeholder="•••"/></label><label className="block text-xs font-semibold">Expiry (MM/YY)<Input className="mt-1 h-11" inputMode="numeric" autoComplete="off" maxLength={5} value={cardExpiry} onChange={e=>{const d=e.target.value.replace(/\D/g,'').slice(0,4);setCardExpiry(d.length>2?d.slice(0,2)+'/'+d.slice(2):d);}} placeholder="MM/YY"/></label></div><Button className="h-11 w-full bg-[#0066FF] font-bold" disabled={cardBusy||!accountId||cardNumber.replace(/\D/g,'').length!==16||cardCvv.length!==3||cardExpiry.length!==5} onClick={redeemCard}>{cardBusy?'Verifying card…':'Redeem card to Real account'}</Button><p className="text-xs text-slate-500">The card is consumed only after the Real account credit succeeds. Already-used cards cannot be redeemed again.</p></div>}
</div></div>}<h1 className="text-3xl font-extrabold tracking-tight">{mode}</h1><p className="mt-1 text-sm text-muted-foreground">Requests are stored in the existing BIGBULLS payment ledger. Balances change only after admin approval.</p>
 {!kycLoading&&!['approved','verified'].includes(String(kyc?.status||''))&&<div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">KYC: {kyc?.status||'not submitted'}. Withdrawals remain subject to KYC and security controls.</div>}
 {mode==='Deposit'&&depositStep==='crypto-form'&&<button type="button" className="mb-3 text-sm font-semibold text-[#0066FF]" onClick={()=>setDepositStep('crypto-list')}>← Back to deposit methods</button>}<div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px]"><Card className="space-y-4 p-5"><b>{mode==='Deposit'?'Payment method':'Payment network'}</b>
 <Select value={walletId} onValueChange={setWalletId}><SelectTrigger><SelectValue placeholder="Choose payment method"/></SelectTrigger><SelectContent>{mode==='Deposit'?methods.map(m=><SelectItem key={m.id} value={m.id}>{m.display_name} · {m.network}</SelectItem>):wallets.map(w=><SelectItem key={w.id} value={w.id}>{w.asset} · {w.network} {w.label}</SelectItem>)}</SelectContent></Select>
 {mode==='Deposit'&&selectedMethod&&<div className="flex items-center gap-3 rounded-xl border bg-card p-3"><img className="h-12 w-12 rounded-md object-contain" src={selectedMethod.logo_url||'/icons/payment-method-fallback.png'} alt={selectedMethod.display_name} onError={e=>{(e.currentTarget as HTMLImageElement).style.visibility='hidden';}}/><div><b className="text-sm">{selectedMethod.display_name}</b><div className="text-xs text-muted-foreground">{selectedMethod.asset} · {selectedMethod.network}</div></div></div>}
 {mode==='Deposit'&&selectedMethod&&<div className="rounded-xl border bg-card p-4"><b className="text-sm">Payment destination</b>{selectedMethod.method_type==='crypto'&&<div className="mx-auto my-3 flex h-48 w-48 items-center justify-center rounded-xl border bg-white p-3"><img className="h-full w-full object-contain" src={"https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data="+encodeURIComponent(destinationText)} alt="Crypto deposit QR code"/></div>}<div className="mt-2 break-all rounded-lg bg-muted p-3 text-left text-xs">{destinationText||'Payment details will be provided by Admin.'}</div><Button size="sm" variant="outline" className="mt-3 w-full" onClick={()=>navigator.clipboard.writeText(destinationText)}>Copy payment details</Button>{selectedMethod.instructions&&<p className="mt-3 text-xs text-muted-foreground">{selectedMethod.instructions}</p>}</div>}
 <label className="block text-xs font-semibold">Real account<Select value={accountId} onValueChange={setAccountId}><SelectTrigger className="mt-1"><SelectValue placeholder="Select Real account"/></SelectTrigger><SelectContent>{real.map(a=><SelectItem key={a.id} value={a.id}>#{a.number} · {a.balance.toFixed(2)} USD</SelectItem>)}</SelectContent></Select></label>
 <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold">Amount USD<Input className="mt-1" type="number" min={mode==='Withdrawal'?0.01:(selectedMethod?.min_amount_usd||1)} max={mode==='Withdrawal'?(real.find(a=>a.id===accountId)?.balance||undefined):(selectedMethod?.max_amount_usd||undefined)} step="any" inputMode="decimal" value={usd} onChange={e=>setUsd(e.target.value)}/></label><label className="block text-xs font-semibold">{cryptoMode?'Amount crypto':'Amount paid (payment currency)'}<Input className="mt-1" type="number" min={mode==='Withdrawal'?0.00000001:undefined} step="any" inputMode="decimal" value={crypto} onChange={e=>setCrypto(e.target.value)} placeholder={cryptoMode?'0.00':'Enter amount paid'}/></label></div>
 {mode==='Deposit'?<>{cryptoMode?<label className="block text-xs font-semibold">Blockchain TXID<Input className="mt-1" value={txid} onChange={e=>setTxid(e.target.value)}/></label>:<label className="block text-xs font-semibold">Transfer reference (optional)<Input className="mt-1" value={txid} onChange={e=>setTxid(e.target.value)}/></label>}<label className="block text-xs font-semibold">Payment proof {cryptoMode?'(optional)':'(required)'}<Input className="mt-1" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={e=>setProof(e.target.files?.[0]||null)}/></label></>:<label className="block text-xs font-semibold">Your withdrawal address<Input className="mt-1" value={destination} onChange={e=>setDestination(e.target.value)}/></label>}
 <Button className="w-full" disabled={busy||(mode==='Deposit'?!methods.length:!wallets.length)||!real.length} onClick={submit}>{busy?'Submitting…':'Submit '+mode+' request'}</Button>
 {otpTxn&&<div className="space-y-2 rounded-lg border p-3"><b className="text-sm">Email OTP verification</b><Input inputMode="numeric" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="6-digit OTP"/><div className="grid grid-cols-2 gap-2"><Button className="w-full" disabled={busy} onClick={verify}>Verify OTP</Button><Button className="w-full" variant="outline" disabled={busy} onClick={sendOtp}>Resend OTP</Button></div></div>}
 </Card><Card className="p-5"><b>Recent requests</b>{txns.length===0?<p className="mt-3 text-sm text-muted-foreground">No payment requests yet.</p>:<div className="mt-3 space-y-3">{txns.slice(0,25).map(x=><div key={x.id} className="border-b pb-3 text-sm"><div className="flex justify-between gap-2"><b className="capitalize">{x.kind} · {x.asset} ({x.network})</b><span className="capitalize">{x.status}</span></div><div className="mt-1 text-xs text-muted-foreground">{Number(x.amount_crypto)} {x.asset} / {Number(x.amount_usd).toFixed(2)} USD</div>{(x.rejection_reason||x.admin_note)&&<div className="mt-1 text-xs text-destructive">{x.rejection_reason||x.admin_note}</div>}</div>)}</div>}</Card></div></div></div>;
}
