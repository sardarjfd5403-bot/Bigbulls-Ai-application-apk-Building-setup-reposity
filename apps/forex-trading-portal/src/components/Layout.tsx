import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { Wallet, LayoutDashboard, LogOut, CandlestickChart, ChartNoAxesCombined, UserRound, Bot, Bell, ChevronRight, ShieldCheck, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { logout, useAuth } from '../lib/previewAuth';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import Logo from './Logo';
import { usePortal } from '../lib/portal';
import { money } from '../lib/symbols';

type Section = { key: string; label: string; icon: typeof Wallet; to: string; subs: { to: string; label: string }[] };
const SECTIONS: Section[] = [
  { key: 'accounts', label: 'Accounts', icon: LayoutDashboard, to: '/', subs: [
    { to: '/', label: 'My accounts' }, { to: '/deposit', label: 'Deposit' }, { to: '/withdraw', label: 'Withdrawal' },
    { to: '/transfer', label: 'Transfer' }, { to: '/history', label: 'Transaction history' }, { to: '/trades', label: 'Trade history' },
  ] },
  { key: 'trade', label: 'Trade', icon: CandlestickChart, to: '/terminal', subs: [] },
  { key: 'performance', label: 'Performance', icon: ChartNoAxesCombined, to: '/analytics', subs: [] },
  { key: 'ai', label: 'BB AI', icon: Bot, to: '/ai', subs: [] },
  { key: 'profile', label: 'Profile', icon: UserRound, to: '/wallet', subs: [
    { to: '/wallet', label: 'Wallet' }, { to: '/verification', label: 'KYC verification' }, { to: '/profile', label: 'Settings & security' },
    { to: '/partner', label: 'IB / Partner' }, { to: '/support', label: 'Support' },
  ] },
];
const sectionOf = (path: string) => SECTIONS.find((s) => s.subs.some((x) => x.to === path) || s.to === path) ?? SECTIONS[0];

export default function Layout() {
  const { user } = useAuth();
  const p = usePortal();
  const { pathname } = useLocation();
  const [mobileMenu, setMobileMenu] = useState(false);
  const current = sectionOf(pathname);
  const displayName = p.profile.firstName ? `${p.profile.firstName} ${p.profile.lastName}` : user?.name || user?.email || 'BIGBULLS Client';
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  const navLink = (section: Section, mobile = false) => (
    <Link key={section.key} to={section.to} onClick={() => setMobileMenu(false)} className={cn(
      'group flex items-center transition-all duration-200',
      mobile ? 'min-w-0 flex-1 flex-col gap-1 py-2 text-[10px] font-bold' : 'gap-3 rounded-xl px-3.5 py-3 text-[13px] font-bold',
      current.key === section.key
        ? (mobile ? 'text-[#1266D6]' : 'bg-[#EAF2FF] text-[#1266D6] shadow-[inset_3px_0_0_#1266D6]')
        : (mobile ? 'text-slate-400' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'),
    )}>
      <section.icon className={mobile ? 'h-[21px] w-[21px]' : 'h-[19px] w-[19px]'} strokeWidth={current.key === section.key ? 2.4 : 1.9} />
      <span className="truncate">{section.label}</span>
    </Link>
  );

  if (pathname === '/terminal') return <Outlet />;
  return (
    <div className="bb-app-shell min-h-[100dvh] bg-[#F6F8FC] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-slate-200/80 bg-white px-4 py-5 lg:flex">
        <Link to="/" className="mb-9 flex items-center px-2"><Logo /></Link>
        <div className="mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.17em] text-slate-400">Workspace</div>
        <nav className="space-y-1">{SECTIONS.map(section => navLink(section))}</nav>
        <div className="mt-auto space-y-4">
          <Link to="/verification" className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 transition hover:bg-blue-50">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#1266D6] shadow-sm"><ShieldCheck size={18}/></span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-extrabold text-slate-800">Account security</span><span className="mt-0.5 block text-[10px] text-slate-500">Verification & protection</span></span>
            <ChevronRight size={15} className="text-slate-400"/>
          </Link>
          <div className="rounded-2xl bg-[#F7F9FD] p-3.5">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400"><Wallet size={14}/> Main wallet</div>
            <div className="num mt-1.5 text-xl font-extrabold tracking-tight text-slate-900">{money(p.wallet)}</div>
            <Link to="/wallet" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#1266D6]">View wallet <ChevronRight size={13}/></Link>
          </div>
          <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF2FF] text-xs font-extrabold text-[#1266D6]">{initials || 'BB'}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-xs font-extrabold text-slate-800">{displayName}</div><div className="truncate text-[10px] text-slate-400">{user?.email}</div></div>
            <button onClick={() => void logout()} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-rose-600" aria-label="Log out"><LogOut size={16}/></button>
          </div>
        </div>
      </aside>
      <div className="min-h-[100dvh] lg:pl-[248px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
          <div className="flex h-[66px] items-center gap-3 px-4 sm:px-6 xl:px-9">
            <div className="lg:hidden"><Logo compact/></div>
            <div className="hidden lg:block"><div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Client portal</div><h1 className="mt-0.5 text-[17px] font-extrabold tracking-tight text-slate-900">{current.label}</h1></div>
            <div className="ml-auto flex items-center gap-2.5">
              <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> Secure client area</span>
              <Link to="/support" aria-label="Support and notifications" className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"><Bell size={17}/></Link>
              <Link to="/profile" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1266D6] text-xs font-extrabold text-white shadow-sm">{initials || 'BB'}</Link>
              <button onClick={() => setMobileMenu(v => !v)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden" aria-label="Open navigation">{mobileMenu ? <X size={18}/> : <Menu size={18}/>}</button>
            </div>
          </div>
          {current.subs.length > 0 && <nav className="hidden gap-1 overflow-x-auto px-6 lg:flex xl:px-9">{current.subs.map(item => <NavLink key={item.to} to={item.to} end className={({isActive}) => cn('whitespace-nowrap border-b-2 px-3 py-3 text-[11px] font-bold transition', isActive ? 'border-[#1266D6] text-[#1266D6]' : 'border-transparent text-slate-400 hover:text-slate-700')}>{item.label}</NavLink>)}</nav>}
        </header>
        {mobileMenu && <div className="fixed inset-0 z-40 bg-slate-950/25 lg:hidden" onClick={() => setMobileMenu(false)}><div className="w-[min(300px,84vw)] bg-white p-5 shadow-2xl" onClick={e => e.stopPropagation()}><div className="mb-7 flex items-center justify-between"><Logo/><button onClick={() => setMobileMenu(false)}><X size={19}/></button></div><nav className="space-y-1">{SECTIONS.map(section => navLink(section))}</nav><Button onClick={() => void logout()} variant="outline" className="mt-8 w-full justify-start rounded-xl"><LogOut size={16} className="mr-2"/> Sign out</Button></div></div>}
        {!p.loading && !p.verified && <div className="mx-4 mt-4 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/80 px-3.5 py-3 text-xs text-blue-900 sm:mx-6 xl:mx-9"><ShieldCheck size={17} className="shrink-0 text-[#1266D6]"/><span className="min-w-0 flex-1">Complete identity verification to access all account services.</span><Link to="/verification" className="shrink-0 font-extrabold text-[#1266D6]">Verify now</Link></div>}
        <main className="mx-auto w-full max-w-[1440px] p-4 pb-24 sm:p-6 sm:pb-24 xl:px-9 xl:py-7"><Outlet/></main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200/90 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-5px_24px_rgba(15,23,42,0.05)] backdrop-blur-xl lg:hidden">{SECTIONS.map(section => navLink(section, true))}</nav>
    </div>
  );
}
