import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { useTrading, Side } from '../lib/store';
import { SYM, money } from '../lib/symbols';
import { initialQuotes } from '../lib/feed';
import AIAutoTradeControl from './AIAutoTradeControl';

type OrderType='Market'|'Limit'|'Stop';
export default function OrderPanel({symbol}:{symbol:string}) {
 const t=useTrading();const s=SYM[symbol]??SYM.EURUSD;const q=t.quotes?.[symbol]??initialQuotes()[symbol]??initialQuotes().EURUSD;
 const [side,setSide]=useState<Side>('buy');const [type,setType]=useState<OrderType>('Market');const [lots,setLots]=useState('0.01');const [price,setPrice]=useState('');
 const volume=Number(lots);const lotHundredths=volume*100;const valid=Number.isFinite(volume)&&volume>=0.01&&volume<=200&&Math.abs(lotHundredths-Math.round(lotHundredths))<1e-8;
 const pending=type!=='Market';const quote=side==='buy'?q.ask:q.bid;const target=Number(price);const normalizedTarget=Number.isFinite(target)?Number(target.toFixed(s.digits)):NaN;
 const submit=async()=>{if(!valid||t.busy||!t.account.id)return;if(type==='Market'){await t.openPosition({symbol,side,volume});return;}if(t.account.type!=='Real'){return;}if(!Number.isFinite(normalizedTarget)||normalizedTarget<=0)return;await t.placePending({symbol,side,kind:type,volume,price:normalizedTarget});setPrice('');};
 const step=(n:number)=>setLots(Math.min(200,Math.max(.01,Math.round(((Number(lots)||.01)+n)*100)/100)).toFixed(2));
 return <div className="flex h-full min-w-0 flex-col gap-3 overflow-y-auto bg-white p-3 sm:p-4">
  <div className="flex items-start justify-between"><div><div className="text-base font-extrabold text-slate-900">{symbol}</div><div className="text-[11px] text-slate-500">{s.name}</div></div><div className="text-right"><div className="text-[9px] font-bold uppercase text-slate-400">Spread</div><div className="num text-xs font-bold text-slate-700">{((q.ask-q.bid)/(s.digits>=3?Math.pow(10,-(s.digits-1)):Math.pow(10,-s.digits))).toFixed(1)} pips</div></div></div>
  <AIAutoTradeControl/>
  <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">{(['Market','Limit','Stop'] as OrderType[]).map(x=><button key={x} onClick={()=>setType(x)} className={cn('rounded-lg py-2 text-[11px] font-extrabold',type===x?'bg-white text-blue-600 shadow-sm':'text-slate-500')}>{x}</button>)}</div>
  {pending&&<div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><label className="mb-1 block text-[10px] font-bold text-slate-500">{type} entry price</label><Input value={price} onChange={e=>setPrice(e.target.value)} onBlur={()=>{if(Number.isFinite(Number(price))&&Number(price)>0)setPrice(Number(price).toFixed(s.digits));}} inputMode="decimal" placeholder={quote.toFixed(s.digits)} className="num h-9 border-0 bg-transparent text-sm font-bold"/></div>}
  <div className="grid h-[58px] grid-cols-[minmax(0,1fr)_94px_minmax(0,1fr)] items-stretch gap-1.5">
   <button type="button" disabled={!valid||t.busy||!t.account.id||(pending&&(t.account.type!=='Real'||!(normalizedTarget>0)))} onClick={()=>{setSide('sell');void (async()=>{if(!valid||t.busy||!t.account.id)return;if(type==='Market'){await t.openPosition({symbol,side:'sell',volume});return;}if(t.account.type!=='Real'||!Number.isFinite(normalizedTarget)||normalizedTarget<=0)return;await t.placePending({symbol,side:'sell',kind:type,volume,price:normalizedTarget});setPrice('');})();}} className={cn('flex min-w-0 flex-col items-center justify-center rounded-lg border-2 px-1 py-1.5 bg-red-500 text-white',side==='sell'?'border-red-700':'border-red-500')}><span className="text-[10px] font-extrabold">SELL</span><span className="num truncate text-sm font-extrabold">{q.bid.toFixed(s.digits)}</span><span className="text-[9px] font-bold opacity-80">BID</span></button>
   <div className="flex h-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-1 py-0.5"><span className="mb-0.5 text-[8px] font-extrabold text-slate-500">LOTS</span><div className="flex w-full items-center gap-0.5"><button onClick={()=>step(-.01)} disabled={!valid||volume<=.01} className="rounded bg-white p-0.5 text-blue-600"><Minus className="h-2.5 w-2.5"/></button><Input aria-label="Lots" value={lots} onChange={e=>setLots(e.target.value)} inputMode="decimal" className="num h-6 min-w-0 border-0 bg-transparent px-0 text-center text-[11px] font-extrabold"/><button onClick={()=>step(.01)} disabled={volume>=200} className="rounded-md bg-white p-1 text-blue-600"><Plus className="h-2.5 w-2.5"/></button></div><span className="mt-0 text-[7px] leading-none text-slate-400">0.01–200</span></div>
   <button type="button" disabled={!valid||t.busy||!t.account.id||(pending&&(t.account.type!=='Real'||!(target>0)))} onClick={()=>{setSide('buy');void (async()=>{if(!valid||t.busy||!t.account.id)return;if(type==='Market'){await t.openPosition({symbol,side:'buy',volume});return;}if(t.account.type!=='Real'||!Number.isFinite(normalizedTarget)||normalizedTarget<=0)return;await t.placePending({symbol,side:'buy',kind:type,volume,price:normalizedTarget});setPrice('');})();}} className={cn('flex min-w-0 flex-col items-center justify-center rounded-lg border-2 px-1 py-1.5',side==='buy'?'border-blue-600 bg-blue-600 text-white':'border-blue-200 bg-white text-blue-600')}><span className="text-[10px] font-extrabold">BUY</span><span className="num truncate text-sm font-extrabold">{q.ask.toFixed(s.digits)}</span><span className="text-[9px] font-bold opacity-80">ASK</span></button>
  </div>
  <div className="text-center text-[10px] text-slate-400">Execution quote · {t.account.type} account · {t.account.number?'#'+t.account.number:'No account selected'}</div>
  {pending&&t.account.type==='Demo'&&<p className="rounded-lg bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-700">Pending orders are not enabled in the current Demo paper-execution service. Use Market orders on Demo; Limit/Stop are available on Real B-Book accounts.</p>}
  {!valid&&<p className="text-center text-[10px] font-semibold text-red-500">Enter a lot size from 0.01 to 200, in 0.01 steps.</p>}

 </div>;
}
