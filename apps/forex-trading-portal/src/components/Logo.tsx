export default function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <img src="/brand/bigbulls-logo.svg" alt="BIGBULLS Global Market"
        className={compact ? 'h-8 w-8 shrink-0 rounded-lg object-contain' : 'h-10 w-10 shrink-0 rounded-xl object-contain'}
        draggable={false} />
      <span className={`min-w-0 leading-none ${compact ? 'hidden sm:block' : 'block'}`}>
        <span className={`block whitespace-nowrap text-[13px] font-extrabold tracking-[0.045em] ${light ? 'text-white' : 'text-slate-950'}`}>BIGBULLS</span>
        <span className={`mt-1 block whitespace-nowrap text-[8px] font-bold tracking-[0.23em] ${light ? 'text-white/70' : 'text-[#1769D2]'}`}>GLOBAL MARKET</span>
      </span>
    </div>
  );
}
