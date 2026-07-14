// src/app/login/page.tsx
import { cookies } from 'next/headers'
import { login } from '@/app/actions/auth'
import LoginFormSwitcher from './LoginFormSwitcher'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; locked?: string }>
}) {
  const { error, locked } = await searchParams
  const hasError = error === 'invalid_credentials'

  const cookieStore = await cookies()
  const hasQuickLogin = cookieStore.get('qlogin')?.value === '1'
  // Show Quick Unlock by default only if this device has it set up AND
  // either middleware explicitly locked us out, or we just landed here fresh.
  const showQuickUnlockDefault = hasQuickLogin && locked === '1'

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; }

        @keyframes blob {
          0%   { transform: translate(0,0) scale(1); }
          33%  { transform: translate(30px,-50px) scale(1.1); }
          66%  { transform: translate(-20px,20px) scale(0.9); }
          100% { transform: translate(0,0) scale(1); }
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes gradient-x {
          0%,100% { background-position: 0% 50%; }
          50%      { background-position: 100% 50%; }
        }

        .font-serif { font-family: 'DM Serif Display', Georgia, serif; }
        .font-mono  { font-family: 'JetBrains Mono', monospace; }

        .animate-blob    { animation: blob 14s infinite alternate ease-in-out; }
        .d2 { animation-delay: 2s; }
        .d4 { animation-delay: 4s; }

        .fade-up { opacity: 0; animation: fade-up 0.9s cubic-bezier(0.16,1,0.3,1) forwards; }
        .d100 { animation-delay: 100ms; }
        .d200 { animation-delay: 200ms; }
        .d300 { animation-delay: 300ms; }

        .animate-gradient { background-size: 200% 200%; animation: gradient-x 5s ease infinite; }

        .btn-glow { transition: all 0.25s ease; }
        .btn-glow:hover {
          box-shadow: 0 0 35px -5px rgba(59,130,246,0.55);
          transform: translateY(-2px);
          filter: brightness(1.1);
        }

        .nav-link { transition: color 0.2s; }
        .nav-link:hover { color: #fff; }

        .input-field {
          display: block;
          width: 100%;
          border-radius: 12px;
          border: 1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04);
          padding: 12px 16px 12px 44px;
          font-size: 14px;
          color: rgba(255,255,255,0.9);
          outline: none;
          transition: all 0.2s;
          font-family: inherit;
        }
        .input-field::placeholder { color: rgba(255,255,255,0.2); }
        .input-field:hover {
          border-color: rgba(255,255,255,0.14);
          background: rgba(255,255,255,0.06);
        }
        .input-field:focus {
          border-color: rgba(59,130,246,0.6);
          background: rgba(59,130,246,0.05);
          box-shadow: 0 0 0 3px rgba(59,130,246,0.1);
        }
      `}</style>

      <div className="min-h-screen bg-[#060810] text-white overflow-x-hidden font-sans">

        {/* ── Navbar ── */}
        <nav
          className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-6 lg:px-14 h-16"
          style={{ background: 'rgba(6,8,16,0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <a href="/" className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'rgba(59,130,246,0.2)', border: '1px solid rgba(59,130,246,0.4)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <span className="font-semibold tracking-tight text-sm">
              Lend<span style={{ color: '#60a5fa' }}>it</span>Be
            </span>
          </a>

          <div className="hidden md:flex items-center gap-8">
            {[['#features', 'Features'], ['#how-it-works', 'How it Works'], ['#testimonials', 'Stories'], ['#about', 'About']].map(([href, label]) => (
              <a key={label} href={href} className="nav-link text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>{label}</a>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/login"
              className="text-sm px-4 py-2 rounded-lg font-medium text-white"
              style={{ background: 'linear-gradient(135deg,#1d4ed8,#3b82f6)' }}
            >
              Sign in
            </a>
            <a
              href="/register"
              className="text-sm px-4 py-2 rounded-lg border text-slate-300 transition-all hover:bg-white/[0.06] hover:border-white/20"
              style={{ borderColor: 'rgba(255,255,255,0.1)' }}
            >
              Get started
            </a>
          </div>
        </nav>

        {/* ── Animated background ── */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
              maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent 100%)',
            }}
          />
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full bg-blue-700/20 blur-[140px] animate-blob" />
          <div className="absolute top-1/3 right-1/4 w-[500px] h-[500px] rounded-full bg-indigo-700/15 blur-[120px] animate-blob d2" />
          <div className="absolute bottom-1/4 left-1/2 w-[400px] h-[400px] rounded-full bg-cyan-700/10 blur-[120px] animate-blob d4" />
        </div>

        {/* ── Main layout ── */}
        <main className="relative z-10 min-h-screen flex pt-16">

          {/* Left branding panel */}
          <div className="hidden lg:flex flex-1 flex-col justify-center px-16 xl:px-24">
            <div className="max-w-lg">
              <div className="fade-up d100 font-mono text-xs tracking-[0.18em] uppercase mb-6"
                style={{ color: 'rgba(255,255,255,0.3)' }}>
                // welcome back
              </div>

              <h1 className="fade-up d100 font-serif leading-[1.05] mb-6">
                <span className="block text-white" style={{ fontSize: 'clamp(2.2rem,4vw,3.5rem)' }}>
                  Your portfolio
                </span>
                <span
                  className="block animate-gradient bg-gradient-to-r from-blue-400 via-cyan-300 to-blue-500 bg-clip-text text-transparent"
                  style={{ fontSize: 'clamp(2.2rem,4vw,3.5rem)' }}
                >
                  awaits you.
                </span>
              </h1>

              <p className="fade-up d200 text-base leading-relaxed mb-10"
                style={{ color: 'rgba(255,255,255,0.4)' }}>
                Sign in to manage your borrowers, track loans, and monitor your lending portfolio in real-time.
              </p>

              <div className="fade-up d300 flex flex-col gap-3">
                {[
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"/>, label: 'Bank-grade security on all sessions' },
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"/>, label: 'Real-time loan and payment updates' },
                  { icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/>, label: 'Compliant with RA 10173 Data Privacy Act' },
                ].map(b => (
                  <div key={b.label} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.15)' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8">{b.icon}</svg>
                    </div>
                    <span className="text-sm" style={{ color: 'rgba(255,255,255,0.4)' }}>{b.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right form panel */}
          <div
            className="w-full lg:w-[480px] xl:w-[520px] flex flex-col justify-center px-6 py-12 lg:px-14"
            style={{
              background: 'rgba(6,8,16,0.7)',
              backdropFilter: 'blur(24px)',
              borderLeft: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <div className="mx-auto w-full max-w-sm">

              {/* Mobile brand */}
              <div className="mb-8 lg:hidden flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center"
                  style={{ background: 'rgba(59,130,246,0.2)', border: '1px solid rgba(59,130,246,0.4)' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                  </svg>
                </div>
                <span className="font-semibold text-sm">Lend<span style={{ color: '#60a5fa' }}>it</span>Be</span>
              </div>

              <LoginFormSwitcher
                showQuickUnlockDefault={showQuickUnlockDefault}
                hasQuickLogin={hasQuickLogin}
                hasError={hasError}
                loginAction={login}
              />

              <p className="mt-8 text-center text-sm" style={{ color: 'rgba(255,255,255,0.3)' }}>
                Don&apos;t have an account?{' '}
                <a href="/register" className="text-blue-400 hover:text-blue-300 transition-colors font-medium">
                  Get started →
                </a>
              </p>

              <div className="mt-10 pt-8 flex items-center justify-center gap-1.5"
                style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <span className="font-mono text-[10px] tracking-widest" style={{ color: 'rgba(255,255,255,0.2)' }}>
                  SECURED · RA 10173 COMPLIANT
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}