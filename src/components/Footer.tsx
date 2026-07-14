// src/components/Footer.tsx

export default function Footer() {
  return (
    <footer className="relative bg-[#030408] border-t border-white/[0.05] pt-20 pb-8 overflow-hidden text-white mt-12">
      
      {/* ── Background Blueprint Grid Fade ── */}
      <div 
        className="absolute inset-0 pointer-events-none" 
        style={{ 
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)', 
          backgroundSize: '32px 32px', 
          maskImage: 'radial-gradient(ellipse 80% 50% at 50% 0%, black 10%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 50% at 50% 0%, black 10%, transparent 70%)'
        }} 
      />

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-8 mb-16">
          
          {/* ── Brand & Status (Left Column) ── */}
          <div className="md:col-span-12 lg:col-span-4 flex flex-col">
            <div className="flex items-center gap-3 mb-6">
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.15)]"
                style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)' }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="font-bold text-xl tracking-wide">
                Lend<span style={{ color: '#60a5fa' }}>it</span>Be
              </span>
            </div>
            
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm mb-8">
              A modern, transparent loan management infrastructure engineered for Philippine lending institutions and cooperatives.
            </p>

            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/10 w-fit">
              <span className="relative flex w-2 h-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span className="text-[11px] font-mono font-medium text-slate-300 tracking-wider">All systems operational</span>
            </div>
          </div>

          {/* ── Platform Links ── */}
          <div className="md:col-span-4 lg:col-span-2 lg:col-start-6">
            <h3 className="text-[11px] font-bold text-white mb-6 uppercase tracking-[0.2em]">Platform</h3>
            <ul className="flex flex-col gap-3">
              {['Features', 'How it Works', 'Pricing', 'Security API'].map((link) => (
                <li key={link}>
                  <a href="#" className="group flex items-center text-sm text-slate-400 hover:text-white transition-all">
                    <span className="text-blue-500 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 mr-2">▹</span>
                    <span className="group-hover:translate-x-1 transition-transform duration-300">{link}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Account Links ── */}
          <div className="md:col-span-4 lg:col-span-2">
            <h3 className="text-[11px] font-bold text-white mb-6 uppercase tracking-[0.2em]">Portal</h3>
            <ul className="flex flex-col gap-3">
              {[['Borrower Login', '/login'], ['Register Account', '/register'], ['Staff Dashboard', '/dashboard']].map(([label, href]) => (
                <li key={label}>
                  <a href={href} className="group flex items-center text-sm text-slate-400 hover:text-white transition-all">
                    <span className="text-blue-500 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 mr-2">▹</span>
                    <span className="group-hover:translate-x-1 transition-transform duration-300">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Terminal / System Readout Widget ── */}
          <div className="md:col-span-4 lg:col-span-3">
            <h3 className="text-[11px] font-bold text-white mb-6 uppercase tracking-[0.2em]">Diagnostics</h3>
            <div className="rounded-xl border border-white/10 bg-[#0a0c10] p-4 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] flex flex-col gap-2 relative overflow-hidden">
              {/* Scanline effect for terminal */}
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%] pointer-events-none opacity-20" />
              
              <div className="flex justify-between items-center border-b border-white/[0.05] pb-2 mb-1">
                <span className="text-[10px] font-mono text-blue-400">SERVER_NODE_01</span>
                <span className="text-[10px] font-mono text-slate-500">🇵🇭 MNL</span>
              </div>
              <p className="text-[10px] font-mono text-slate-400">
                <span className="text-emerald-400">✔</span> DB_CONNECTION: <span className="text-slate-300">ESTABLISHED</span>
              </p>
              <p className="text-[10px] font-mono text-slate-400">
                <span className="text-emerald-400">✔</span> ENCRYPTION: <span className="text-slate-300">AES-256-GCM</span>
              </p>
              <p className="text-[10px] font-mono text-slate-400">
                <span className="text-emerald-400">✔</span> LATENCY: <span className="text-slate-300">14ms</span>
              </p>
              <p className="text-[10px] font-mono mt-2 flex items-center">
                <span className="text-blue-500 mr-2">~</span> 
                <span className="w-1.5 h-3 bg-blue-400 animate-pulse" />
              </p>
            </div>
          </div>

        </div>

        {/* ── Bottom Bar ── */}
        <div 
          className="flex flex-col md:flex-row items-center justify-between gap-4 pt-8" 
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          <div className="flex items-center gap-6">
            <p className="text-[11px] font-mono text-slate-500">
              © {new Date().getFullYear()} LenditBe. All rights reserved.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
            <span>Engineered by</span>
            <span className="text-slate-300 font-semibold">LIBE Inc.</span>
            <span className="text-slate-600 px-1">|</span>
            <span className="text-blue-400/70">Lend With Confidence</span>
          </div>
        </div>
      </div>
    </footer>
  )
}