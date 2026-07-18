// src/app/products/[id]/page.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Product = {
  id: string
  name: string
  description: string | null
  category: string
  image_url: string | null
  price: number
  min_down_payment_pct: number
  available_terms: number[]
  stock_quantity: number | null
  merchants?: { name: string } | null
}

const PESO = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 })
const INTEREST_RATE = 0.025 // monthly flat rate, mirrors the RPC default

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [term, setTerm] = useState<number | null>(null)
  const [downPaymentPct, setDownPaymentPct] = useState<number>(0.2)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    supabase
      .from('products')
      .select('*, merchants(name)')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (data) {
          setProduct(data as Product)
          setTerm(data.available_terms[0])
          setDownPaymentPct(data.min_down_payment_pct)
        } else if (error) {
          setError('Product not found.')
        }
        setLoading(false)
      })
  }, [id])

  const minDownPayment = product ? product.price * product.min_down_payment_pct : 0
  const downPaymentAmount = product ? product.price * downPaymentPct : 0
  const financedAmount = product ? product.price - downPaymentAmount : 0

  const monthlyAmortization = useMemo(() => {
    if (!term || !financedAmount) return 0
    return (financedAmount * (1 + INTEREST_RATE * term)) / term
  }, [financedAmount, term])

  const totalPayable = useMemo(() => (term ? monthlyAmortization * term + downPaymentAmount : 0), [monthlyAmortization, term, downPaymentAmount])

  async function handleApply() {
    if (!product || !term) return
    setSubmitting(true)
    setError(null)
    try {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        router.push('/login')
        return
      }
      const { data: borrower, error: borrowerErr } = await supabase
        .from('borrowers')
        .select('id')
        .eq('profile_id', userData.user.id)
        .single()
      if (borrowerErr || !borrower) {
        setError('Complete your borrower KYC registration before applying for financing.')
        setSubmitting(false)
        return
      }

      const { error: rpcError } = await supabase.rpc('apply_product_financing', {
        p_borrower_id: borrower.id,
        p_product_id: product.id,
        p_term_months: term,
        p_down_payment_amount: downPaymentAmount,
      })

      if (rpcError) {
        setError(rpcError.message)
        setSubmitting(false)
        return
      }

      setSuccess(true)
      setSubmitting(false)
    } catch (e) {
      setError('Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap');
        :root {
          --bg: #F7F6F3; --bg-2: #EFEDE8; --bg-card: #FFFFFF;
          --ink: #141210; --ink-2: #3D3A35; --ink-3: #7A756D; --ink-4: #B8B2A8;
          --blue: #1D4ED8; --blue-mid: #2563EB; --blue-bg: rgba(37,99,235,0.07); --blue-bdr: rgba(37,99,235,0.18);
          --line: rgba(0,0,0,0.08); --line-md: rgba(0,0,0,0.12);
        }
        .font-serif { font-family: 'DM Serif Display', Georgia, serif; }
        .font-mono { font-family: 'JetBrains Mono', monospace; }
        .card { background: var(--bg-card); border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
        .term-btn {
          padding: 10px 8px; border-radius: 10px; text-align: center; cursor: pointer;
          border: 1px solid var(--line-md); background: #fff; transition: all 0.15s ease; font-size: 13px; font-weight: 600;
        }
        .term-btn.active { background: var(--blue-mid); border-color: var(--blue-mid); color: #fff; }
        .btn-primary {
          display: inline-flex; align-items: center; justify-content:center; gap: 8px;
          padding: 13px 24px; border-radius: 10px; background: var(--blue-mid); color: #fff;
          font-size: 14px; font-weight: 600; border: none; cursor: pointer; width: 100%;
          transition: all 0.2s ease; box-shadow: 0 2px 8px rgba(37,99,235,0.3);
        }
        .btn-primary:hover:not(:disabled) { background: var(--blue); transform: translateY(-1px); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
        input[type=range] { accent-color: var(--blue-mid); }
      `}</style>

      <div style={{ background: 'var(--bg)', color: 'var(--ink)' }} className="min-h-screen px-6 py-16">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="text-center text-sm font-mono" style={{ color: 'var(--ink-4)' }}>Loading…</div>
          ) : !product ? (
            <div className="text-center text-sm font-mono" style={{ color: 'var(--ink-4)' }}>{error ?? 'Product not found.'}</div>
          ) : (
            <div className="grid md:grid-cols-2 gap-10">
              {/* Product image + info */}
              <div>
                <div className="relative rounded-2xl overflow-hidden aspect-[4/3] mb-6" style={{ border: '1px solid var(--line)' }}>
                  {product.image_url && <Image src={product.image_url} alt={product.name} fill className="object-cover" />}
                </div>
                <div className="font-mono text-xs mb-2" style={{ color: 'var(--blue-mid)' }}>{product.merchants?.name ?? 'Partner'}</div>
                <h1 className="font-serif mb-3" style={{ fontSize: '2rem' }}>{product.name}</h1>
                <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--ink-3)' }}>{product.description}</p>
                <div className="font-serif" style={{ fontSize: '1.75rem', color: 'var(--ink)' }}>{PESO.format(product.price)}</div>
                {product.stock_quantity !== null && (
                  <div className="font-mono text-xs mt-1" style={{ color: 'var(--ink-4)' }}>{product.stock_quantity} units available</div>
                )}
              </div>

              {/* Financing calculator */}
              <div className="card p-6 h-fit">
                {success ? (
                  <div className="text-center py-8">
                    <div className="font-serif text-2xl mb-2" style={{ color: 'var(--blue-mid)' }}>Financing approved!</div>
                    <p className="text-sm mb-6" style={{ color: 'var(--ink-3)' }}>
                      Your {product.name} financing is active. Check your dashboard for the repayment schedule.
                    </p>
                    <button className="btn-primary" onClick={() => router.push('/dashboard')}>Go to dashboard</button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-sm font-semibold mb-5" style={{ color: 'var(--ink)' }}>Financing calculator</h2>

                    <div className="mb-5">
                      <div className="text-xs font-semibold mb-2" style={{ color: 'var(--ink-3)' }}>Loan term</div>
                      <div className="grid grid-cols-4 gap-2">
                        {product.available_terms.map((t) => (
                          <div key={t} className={`term-btn ${term === t ? 'active' : ''}`} onClick={() => setTerm(t)}>
                            {t}mo
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold" style={{ color: 'var(--ink-3)' }}>Down payment</span>
                        <span className="font-mono text-xs" style={{ color: 'var(--blue-mid)' }}>
                          {(downPaymentPct * 100).toFixed(0)}% · {PESO.format(downPaymentAmount)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={product.min_down_payment_pct}
                        max={0.8}
                        step={0.05}
                        value={downPaymentPct}
                        onChange={(e) => setDownPaymentPct(parseFloat(e.target.value))}
                        className="w-full"
                      />
                      <div className="font-mono text-[10px] mt-1" style={{ color: 'var(--ink-4)' }}>
                        Minimum required: {PESO.format(minDownPayment)}
                      </div>
                    </div>

                    <div className="rounded-xl p-4 mb-6" style={{ background: 'var(--blue-bg)', border: '1px solid var(--blue-bdr)' }}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs" style={{ color: 'var(--ink-3)' }}>Amount financed</span>
                        <span className="font-mono text-xs font-semibold">{PESO.format(financedAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs" style={{ color: 'var(--ink-3)' }}>Monthly amortization</span>
                        <span className="font-serif text-lg" style={{ color: 'var(--blue-mid)' }}>{PESO.format(monthlyAmortization)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs" style={{ color: 'var(--ink-3)' }}>Total payable</span>
                        <span className="font-mono text-xs font-semibold">{PESO.format(totalPayable)}</span>
                      </div>
                    </div>

                    {error && (
                      <div className="text-xs mb-4 p-3 rounded-lg" style={{ background: 'rgba(185,28,28,0.06)', color: '#b91c1c', border: '1px solid rgba(185,28,28,0.15)' }}>
                        {error}
                      </div>
                    )}

                    <button className="btn-primary" onClick={handleApply} disabled={submitting || !term}>
                      {submitting ? 'Processing…' : 'Apply for financing'}
                    </button>
                    <p className="font-mono text-[10px] mt-3 text-center" style={{ color: 'var(--ink-4)' }}>
                      Instant approval based on your available credit limit
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}