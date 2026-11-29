type Props = {
  compact?: boolean
}

export function Logo({ compact = false }: Props) {
  return (
    <div className="flex select-none items-center gap-3">
      <div className="relative grid h-10 w-10 place-items-center rounded-[14px] border border-white/20 bg-[linear-gradient(145deg,rgba(255,255,255,0.16),rgba(255,255,255,0.035))] shadow-[0_10px_30px_rgba(0,0,0,0.4),0_0_26px_rgba(139,124,255,0.18)] backdrop-blur-xl">
        <div className="pointer-events-none absolute -inset-1 rounded-[18px] bg-[#7a69ff]/12 blur-lg" />
        <div className="pointer-events-none absolute inset-[1px] rounded-[13px] bg-[linear-gradient(145deg,rgba(255,255,255,0.22),transparent_55%)]" />
        <span className="relative text-[11.5px] font-bold tracking-[-0.07em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
          TDG
        </span>
        <span className="absolute bottom-[9px] left-[11px] right-[11px] h-px rounded-full bg-gradient-to-r from-transparent via-white/55 to-transparent" />
      </div>

      <div className="leading-[1.12]">
        <div
          className={`${compact ? 'text-[13px]' : 'text-[15px]'} font-semibold tracking-[-0.025em] text-white`}
        >
          TDG<span className="text-[#b9adff]">.</span>
        </div>
        <div className="text-[9.5px] font-medium tracking-[0.11em] text-white/40 uppercase">
          Compartilhar Tela
        </div>
      </div>
    </div>
  )
}
