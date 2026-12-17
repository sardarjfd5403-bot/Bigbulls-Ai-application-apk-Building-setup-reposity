import { createContext, useContext, useEffect, useMemo, useState, ReactNode, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Quotes, initialQuotes, subscribePrices, quoteToUsd } from './feed';
import { SYM, SYMBOLS } from './symbols';
import { bigbullsBackend, TradingAccountRow } from './bigbullsBackend';
import { supabase } from './supabase';

export type Side = 'buy' | 'sell';
export type Account = { id:string; number:string; type:'Real'|'Demo'; platform:string; kind:'Standard'|'Pro'|'Cent'; leverage:number; balance:number; currency:string; terminalProtocol:string; serverName:string; status:string };
export type Position = { id:string; accountId:string; symbol:string; side:Side; volume:number; openPrice:number; sl?:number; tp?:number; openTime:number; floating?:number };
export type Pending = { id:string; accountId:string; symbol:string; side:Side; kind:'Limit'|'Stop'; volume:number; price:number; sl?:number; tp?:number; created:number };
export type Closed = Position & { closePrice:number; closeTime:number; profit:number; reason:string };
export type Txn = { id:string; accountId:string; type:'Deposit'|'Withdrawal'|'Transfer'; method:string; amount:number; status:string; time:number };
type State = { accounts:Account[]; activeId:string; positions:Position[]; pending:Pending[]; history:Closed[]; txns:Txn[]; favorites:string[] };
const emptyState:State={accounts:[],activeId:'',positions:[],pending:[],history:[],txns:[],favorites:['EURUSD','XAUUSD','BTCUSD','GBPUSD','USDJPY','US30']};
const executionSymbol=(s:string)=>({BTCUSD:'BTCUSDT',ETHUSD:'ETHUSDT',SOLUSD:'SOLUSDT',XRPUSD:'XRPUSDT',BNBUSD:'BNBUSDT'} as Record<string,string>)[s]||s;
const mapAccount=(a:TradingAccountRow):Account=>({id:a.id,number:String(a.account_number),type:a.account_mode==='real'?'Real':'Demo',platform:'BIGBULLS Terminal',kind:(a.account_type||'Standard') as Account['kind'],leverage:Number(String(a.requested_leverage||'100').replace(/^1:/,''))||100,balance:Number(a.balance||0),currency:a.currency||'USD',terminalProtocol:a.terminal_protocol||'BIGBULLS_NATIVE',serverName:a.server_name||'',status:a.status||'pending'});
const mapPosition=(p:any):Position=>({id:p.id,accountId:p.account_id,symbol:p.symbol,side:String(p.side).toLowerCase()==='buy'?'buy':'sell',volume:Number(p.quantity),openPrice:Number(p.entry_price),sl:p.stop_loss==null?undefined:Number(p.stop_loss),tp:p.take_profit==null?undefined:Number(p.take_profit),openTime:Date.parse(p.opened_at||p.created_at||new Date().toISOString()),floating:Number(p.floating_pnl??p.unrealized_pnl??0)});
export function positionPips(p:Position,q:Quotes){
 const info=SYM[p.symbol]; if(!info)return 0;
 const quote=q[p.symbol]; if(!quote)return 0;
 const exit=p.side==='buy'?quote.bid:quote.ask;
 const pipSize=info.digits===5||info.digits===3?Math.pow(10,-(info.digits-1)):Math.pow(10,-info.digits);
 return ((p.side==='buy'?exit-p.openPrice:p.openPrice-exit)/pipSize);
}
export function pnl(p:Position,q:Quotes){
 const info=SYM[p.symbol]; const quote=q[p.symbol]; if(!info||!quote)return Number(p.floating||0);
 const exit=p.side==='buy'?quote.bid:quote.ask;
 const priceMove=p.side==='buy'?exit-p.openPrice:p.openPrice-exit;
 return priceMove*info.contract*p.volume*quoteToUsd(p.symbol,q);
}
export function marginFor(symbol:string,volume:number,leverage:number,q:Quotes){const s=SYM[symbol];if(!s||!q[symbol])return 0;return volume*s.contract*q[symbol].ask*quoteToUsd(symbol,q)/Math.max(1,leverage);}
function useEngine(){
 const [quotes,setQuotes]=useState<Quotes>(initialQuotes);
 const [state,setState]=useState<State>(emptyState);
 const [busy,setBusy]=useState(false);
 const accountsRef=useRef(state.accounts); useEffect(()=>{accountsRef.current=state.accounts;},[state.accounts]);
 const refresh=useCallback(async()=>{
  const [userResult, rows, history]=await Promise.all([supabase.auth.getUser(),bigbullsBackend.accounts(),bigbullsBackend.transactionHistory()]);
  if(userResult.error)throw userResult.error;
  const userId=userResult.data.user?.id;if(!userId)throw new Error('Please sign in to view trade history.');
  const [realClosed,demoClosed,cardTopups]=await Promise.all([supabase.from('bb_bbook_positions').select('id,account_id,symbol,side,quantity,entry_price,mark_price,realized_pnl,close_reason,opened_at,closed_at').eq('user_id',userId).eq('status','CLOSED').order('closed_at',{ascending:false}).limit(1000),supabase.from('bb_paper_execution_trades').select('id,account_id,symbol,side,quantity,entry_price,exit_price,mark_price,realized_pnl,close_reason,opened_at,closed_at').eq('user_id',userId).eq('status','CLOSED').order('closed_at',{ascending:false}).limit(1000),supabase.from('account_balance_ledger').select('id,account_id,amount,created_at').eq('user_id',userId).eq('entry_type','topup_card_credit').order('created_at',{ascending:false}).limit(250)]);
  if(realClosed.error||demoClosed.error||cardTopups.error)throw realClosed.error||demoClosed.error||cardTopups.error;
  const closedTrades=[...(realClosed.data||[]),...(demoClosed.data||[])].filter((x:any)=>SYM[x.symbol]&&x.account_id).map((x:any)=>({...mapPosition(x),closePrice:Number(x.exit_price??x.mark_price??x.entry_price),closeTime:Date.parse(x.closed_at||x.opened_at),profit:Number(x.realized_pnl||0),reason:x.close_reason||'Closed'})).filter((x:any)=>Number.isFinite(x.closeTime));
  let accounts=rows.filter(a=>!a.archived_at&&!a.deleted_at).map(mapAccount);
  // Demo balances live in the paper-execution ledger, not trading_accounts.balance.
  // Hydrate every Demo card from that ledger so inactive accounts also show their real virtual balance.
  accounts=await Promise.all(accounts.map(async a=>{
   if(a.type!=='Demo')return a;
   try{
    const status:any=await bigbullsBackend.demoStatus(a.id);
    const ledgerBalance=Number(status?.ledger?.virtual_balance??status?.ledger?.balance);
    return Number.isFinite(ledgerBalance)?{...a,balance:ledgerBalance}:a;
   }catch(error){console.warn('Demo ledger balance refresh failed',a.id,error);return a;}
  }));
  const walletTxns=(history.wallet||[]).map<Txn>((x:any)=>({
   id:x.id,accountId:x.account_id||'',type:x.kind==='deposit'?'Deposit':'Withdrawal',
   method:[x.asset,x.network].filter(Boolean).join(' / ')||'Wallet',
   amount:Number(x.amount_usd||0),
   status:['approved','completed','confirmed'].includes(String(x.status).toLowerCase())?'Done':String(x.status||'Pending').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()),
   time:Date.parse(x.created_at)
  }));
  const accountLabel=(id:string|null|undefined)=>id?(accounts.find(a=>a.id===id)?.number?'Account #'+accounts.find(a=>a.id===id)?.number:'Trading account'):'Main Wallet';
  const accountTxns=(history.accountTransfers||[]).map<Txn>((x:any)=>({
   id:x.id,accountId:x.from_account||x.to_account||'',type:'Transfer',method:accountLabel(x.from_account)+' → '+accountLabel(x.to_account),
   amount:Number(x.amount_usd||0),status:['approved','completed'].includes(String(x.status).toLowerCase())?'Done':String(x.status||'Pending').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()),time:Date.parse(x.created_at)
  }));
  const fundTxns=(history.fundTransfers||[]).map<Txn>((x:any)=>({
   id:x.id,accountId:x.from_account_id||x.to_account_id||'',type:'Transfer',
   method:(x.from_type==='wallet'?'Main Wallet':accountLabel(x.from_account_id))+' → '+(x.to_type==='wallet'?'Main Wallet':accountLabel(x.to_account_id)),
   amount:Number(x.amount||0),status:['completed','approved'].includes(String(x.status).toLowerCase())?'Done':String(x.status||'Pending').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()),time:Date.parse(x.created_at)
  }));
  const cardTxns=(cardTopups.data||[]).map<Txn>((x:any)=>({id:'card-'+x.id,accountId:x.account_id,type:'Deposit',method:'BIGBULLS Card Top-up',amount:Number(x.amount||0),status:'Done',time:Date.parse(x.created_at)}));
  const txns=[...walletTxns,...accountTxns,...fundTxns,...cardTxns].filter(x=>Number.isFinite(x.time)).sort((a,b)=>b.time-a.time);
  setState(old=>({...old,accounts,txns,history:closedTrades,activeId:accounts.some(a=>a.id===old.activeId&&a.status==='approved')?old.activeId:(accounts.find(a=>a.status==='approved')?.id||'')}));
 },[]);
 const refreshAccount=useCallback(async(accountId:string)=>{
  const account=accountsRef.current.find(a=>a.id===accountId); if(!account)return;
  if(account.type==='Real'){
   const result:any=await bigbullsBackend.realStatus(accountId);
   const all=(result.positions||[]).map(mapPosition);
   const active=all.filter((p:Position)=>!((result.positions||[]).find((x:any)=>x.id===p.id)?.status!=='OPEN'));
   const closed=(result.positions||[]).filter((p:any)=>p.status==='CLOSED').map((p:any)=>({...mapPosition(p),closePrice:Number(p.mark_price||p.exit_price||p.entry_price),closeTime:Date.parse(p.closed_at||p.opened_at),profit:Number(p.realized_pnl||0),reason:p.close_reason||'Closed'}));
   const {data:orders,error}=await supabase.from('bb_bbook_pending_orders').select('*').eq('account_id',accountId).eq('status','PENDING').order('created_at',{ascending:false});
   if(error)throw error;
   const pending=(orders||[]).map((o:any)=>({id:o.id,accountId,symbol:o.symbol,side:o.side.toLowerCase(),kind:(String(o.order_type).includes('LIMIT')?'Limit':'Stop') as 'Limit'|'Stop',volume:Number(o.quantity),price:Number(o.target_price),sl:o.stop_loss==null?undefined:Number(o.stop_loss),tp:o.take_profit==null?undefined:Number(o.take_profit),created:Date.parse(o.created_at)}));
   setState(old=>({...old,accounts:old.accounts.map(a=>a.id===accountId?{...a,balance:Number(result.metrics?.balance??a.balance)}:a),positions:old.positions.filter(p=>p.accountId!==accountId).concat(active),pending:old.pending.filter(p=>p.accountId!==accountId).concat(pending),history:old.history.filter(p=>p.accountId!==accountId).concat(closed)}));
  }else{
   const result:any=await bigbullsBackend.demoStatus(accountId);
   const trades=result.trades||[];
   const active=trades.filter((p:any)=>p.status==='OPEN').map(mapPosition);
   const closed=trades.filter((p:any)=>p.status==='CLOSED').map((p:any)=>({...mapPosition(p),closePrice:Number(p.exit_price||p.mark_price||p.entry_price),closeTime:Date.parse(p.closed_at||p.opened_at),profit:Number(p.realized_pnl||0),reason:p.close_reason||'Closed'}));
   const balance=Number(result.ledger?.virtual_balance??result.ledger?.balance??account.balance);
   setState(old=>({...old,accounts:old.accounts.map(a=>a.id===accountId?{...a,balance}:a),positions:old.positions.filter(p=>p.accountId!==accountId).concat(active),pending:old.pending.filter(p=>p.accountId!==accountId),history:old.history.filter(p=>p.accountId!==accountId).concat(closed)}));
  }
 },[]);
 useEffect(()=>{const stop=subscribePrices(setQuotes);let alive=true;refresh().catch(e=>toast.error(e.message||'Unable to load trading accounts'));return()=>{alive=false;stop();};},[refresh]);
 useEffect(()=>{if(!state.activeId)return;let alive=true;const sync=()=>{if(alive&&!document.hidden)void refreshAccount(state.activeId).catch(e=>console.warn('Account refresh failed',e));};sync();const id=setInterval(sync,5000);window.addEventListener('pageshow',sync);document.addEventListener('visibilitychange',sync);return()=>{alive=false;clearInterval(id);window.removeEventListener('pageshow',sync);document.removeEventListener('visibilitychange',sync);};},[state.activeId,refreshAccount]);
 useEffect(()=>{let alive=true;let channel:any=null;let refreshTimer:ReturnType<typeof setTimeout>|undefined;const schedule=()=>{if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(!alive)return;void refresh().then(()=>{if(alive&&state.activeId)return refreshAccount(state.activeId);}).catch(e=>console.warn('Realtime client refresh failed',e));},300);};supabase.auth.getUser().then(({data})=>{if(!alive||!data.user)return;channel=bigbullsBackend.subscribeClientData(data.user.id,schedule);});return()=>{alive=false;if(refreshTimer)clearTimeout(refreshTimer);if(channel)void supabase.removeChannel(channel);};},[refresh,refreshAccount,state.activeId]);
 const account=state.accounts.find(a=>a.id===state.activeId)||state.accounts[0]||{id:'',number:'—',type:'Demo' as const,platform:'BIGBULLS Terminal',kind:'Standard' as const,leverage:100,balance:0,currency:'USD' as const,status:'pending'};
 const positions=state.positions.filter(p=>p.accountId===account.id),pending=state.pending.filter(p=>p.accountId===account.id),history=state.history.filter(p=>p.accountId===account.id);
 const floating=positions.reduce((n,p)=>n+pnl(p,quotes),0),margin=positions.reduce((n,p)=>n+marginFor(p.symbol,p.volume,account.leverage,quotes),0),equity=account.balance+floating,free=equity-margin,level=margin>0?equity/margin*100:0;
 const run=async(fn:()=>Promise<any>,success?:string)=>{
  if(busy)return false;
  setBusy(true);
  try{
   await fn();
   if(success)toast.success(success);
   // Do not hold the order/close action open while secondary account/history reads finish.
   void refresh().then(()=>account.id?refreshAccount(account.id):undefined).catch(e=>console.warn('Post-execution refresh failed',e));
   return true;
  }catch(e:any){toast.error(e?.message||'BIGBULLS server request failed');return false;}
  finally{setBusy(false);}
 };
 const actions={
  setActive:(id:string)=>setState(s=>({...s,activeId:id})),
  toggleFav:(sym:string)=>setState(s=>({...s,favorites:s.favorites.includes(sym)?s.favorites.filter(x=>x!==sym):[...s.favorites,sym]})),
  openPosition:(o:{symbol:string;side:Side;volume:number;sl?:number;tp?:number})=>{if(!account.id)return false;return run(async()=>{if(account.type==='Real')await bigbullsBackend.realOpen(account.id,{symbol:executionSymbol(o.symbol),side:o.side.toUpperCase() as 'BUY'|'SELL',quantity:o.volume,stop_loss:o.sl??null,take_profit:o.tp??null});else{await bigbullsBackend.demoOpen(account.id,{symbol:executionSymbol(o.symbol),side:o.side.toUpperCase() as 'BUY'|'SELL',quantity:o.volume,stop_loss:o.sl??null,take_profit:o.tp??null});}},'Order placed successfully');},
  placePending:(o:Omit<Pending,'id'|'accountId'|'created'>)=>{if(!account.id||account.type!=='Real'){toast.error('Pending orders are currently supported by the Real B-Book engine only.');return false;}return run(()=>bigbullsBackend.realPending(account.id,{symbol:executionSymbol(o.symbol),side:o.side.toUpperCase() as 'BUY'|'SELL',order_type:o.side.toUpperCase()+'_'+o.kind.toUpperCase(),quantity:o.volume,target_price:o.price,stop_loss:o.sl??null,take_profit:o.tp??null}),'Pending order placed successfully');},
  cancelPending:(id:string)=>run(()=>bigbullsBackend.realCancelPending(account.id,id),'Pending order cancelled'),
  closePosition:(id:string)=>run(()=>account.type==='Real'?bigbullsBackend.realClose(account.id,id):bigbullsBackend.demoClose(account.id,id),'Order closed successfully'),
  closeAll:(filter:'all'|'profit'|'loss')=>run(async()=>{
   const selected=positions.filter(p=>filter==='all'||(filter==='profit'?pnl(p,quotes)>0:pnl(p,quotes)<0));
   const results=await Promise.allSettled(selected.map(p=>account.type==='Real'?bigbullsBackend.realClose(account.id,p.id):bigbullsBackend.demoClose(account.id,p.id)));
   const failed=results.filter(r=>r.status==='rejected');
   if(failed.length)throw new Error(`${selected.length-failed.length} closed; ${failed.length} close request(s) failed. Refresh and retry remaining trades.`);
  },'Orders closed successfully'),
  modifyPosition:(id:string,sl?:number,tp?:number)=>run(async()=>{if(account.type==='Real'){await bigbullsBackend.realModify(account.id,id,sl??null,tp??null);return;}await bigbullsBackend.demoModify(account.id,id,sl??null,tp??null);},'Stop Loss / Take Profit update submitted'),
  transact:(_accountId:string,_type:any,_method:string,_amount:number)=>{toast.error('Use the secure BIGBULLS payment workflow; local balance credit is disabled.');return false;},
  transfer:(_fromId:string,_toId:string,_amount:number)=>{toast.error('Local transfers are disabled until the existing server transfer workflow is wired.');return false;},
  openAccount:(a:{type:'Real'|'Demo';kind:Account['kind'];platform:string;leverage:number;currency:string;nickname:string})=>run(async()=>{const {data,error}=await supabase.rpc('create_client_trading_account',{p_account_mode:a.type.toLowerCase(),p_account_type:a.kind,p_currency:a.currency,p_display_name:a.nickname.trim()||a.kind+' '+a.type,p_platform:'BIGBULLS Terminal',p_leverage:'1:'+String(a.leverage)});if(error)throw error;if(data===null||data===undefined||String(data).trim()==='')throw new Error('Account service did not return an account number.');const rows=await bigbullsBackend.accounts();const created=rows.find(row=>String(row.account_number)===String(data));if(!created)throw new Error('Account request was accepted, but the new account is not visible yet. Refresh My Accounts in a moment.');setState(old=>({...old,accounts:rows.filter(row=>!row.archived_at&&!row.deleted_at).map(mapAccount),activeId:created.status==='approved'?created.id:old.activeId}));},'BIGBULLS Terminal account request submitted.'),
  walletMove:(_accountId:string,_amount:number)=>{toast.error('Local wallet mutation is disabled.');return false;},
  setLeverage:(_id:string,_leverage:number)=>{toast.error('Leverage changes require the existing account-management workflow.');},
  resetDemo:(id:string)=>run(()=>bigbullsBackend.demoSetBalance(id,10000,'set'),'Demo balance reset requested'),
  adjustDemoBalance:async(id:string,amount:number,operation:'set'|'topup')=>{
   if(busy)return false;
   setBusy(true);
   try{
    await bigbullsBackend.demoSetBalance(id,amount,operation);
    // Re-read the authoritative ledger after the adjustment instead of trusting
    // the mutation response shape or the stale trading_accounts.balance column.
    const status:any=await bigbullsBackend.demoStatus(id);
    const balance=Number(status?.ledger?.virtual_balance??status?.ledger?.balance);
    if(!Number.isFinite(balance))throw new Error('Demo balance was adjusted, but the refreshed ledger balance is unavailable. Refresh and retry.');
    setState(old=>({...old,activeId:id,accounts:old.accounts.map(a=>a.id===id?{...a,balance}:a)}));
    await refreshAccount(id);
    toast.success(operation==='topup'?'Demo balance topped up':'Demo balance updated');
    return true;
   }catch(e:any){toast.error(e?.message||'Unable to adjust Demo balance');return false;}
   finally{setBusy(false);}
  },
  archive:(id:string)=>run(()=>bigbullsBackend.manageTradingAccount(id,'archive'),'Account archived securely'),
 };
 return {quotes,state,account,positions,pending,history,floating,margin,equity,free,level,busy,refresh,...actions};
}
type Engine=ReturnType<typeof useEngine>;
const Ctx=createContext<Engine|null>(null);
export function TradingProvider({children}:{children:ReactNode}){const engine=useEngine();const value=useMemo(()=>engine,[engine]);return <Ctx.Provider value={value}>{children}</Ctx.Provider>;}
export const useTrading=()=>{const c=useContext(Ctx);if(!c)throw new Error('useTrading outside provider');return c;};
