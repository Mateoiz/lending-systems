// src/app/products/page.tsx
'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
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
  merchant_id: string | null
  merchants?: { name: string } | null
}

const PESO = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 })

function estimateMonthly(price: number, downPct: number, term: number, rate = 0.025) {
  const financed = price * (1 - downPct)
  return (financed * (1 + rate * term)) / term
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [category, setCategory] = useState<string>('all')

  useEffect(() => {
    const supabase = createClient()
    supabase
      .from('products')
      .select('*, merchants(name)')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) setProducts(data as Product[])
        setLoading(false)
      })
  }, [])

  const categories = ['all', ...Array.from(new Set(products.map((p) => p.category)))]
  const filtered = category === 'all' ? products : products.filter((p) => p.category === category)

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
        .card {
          background: var(--bg-card); border: 1px solid var(--line); border-radius: 16px;
          transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease;
          box-shadow: 0 2px 8px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.03);
        }
        .card:hover { transform: translateY(-4px); box-shadow: 0 16px 40px rgba(0,0,0,0.1); border-color: var(--line-md); }
        .chip {
          padding: 6px 14px; border-radius: 9999px; font-size: 12px; font-weight: 600;
          border: 1px solid var(--line-md); color: var(--ink-3); background: var(--bg-card);
          cursor: pointer; transition: all 0.2s ease; text-transform: capitalize;
        }
        .chip.active { background: var(--blue-mid); border-color: var(--blue-mid); color: #fff; }
        .section-tag {
          display:inline-flex; align-items:center; gap:6px; padding:4px 12px; border-radius:9999px;
          background: var(--blue-bg); border: 1px solid var(--blue-bdr); color: var(--blue-mid);
          font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:0.1em; font-family:'JetBrains Mono',monospace;
        }
      `}</style>

      <div style={{ background: 'var(--bg)', color: 'var(--ink)' }} className="min-h-screen px-6 py-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <div className="section-tag mb-4">Shop & Finance</div>
            <h1 className="font-serif mb-3" style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}>
              Get it now, <span style={{ color: 'var(--blue-mid)', fontStyle: 'italic' }}>pay monthly.</span>
            </h1>
            <p className="text-sm max-w-xl mx-auto" style={{ color: 'var(--ink-3)' }}>
              Browse products from our partner merchants and apply for financing in minutes — no cash upfront beyond your down payment.
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 flex-wrap mb-10">
            {categories.map((c) => (
              <button key={c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="text-center text-sm font-mono" style={{ color: 'var(--ink-4)' }}>Loading products…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-sm font-mono" style={{ color: 'var(--ink-4)' }}>No products in this category yet.</div>
          ) : (
            <div className="grid md:grid-cols-3 gap-5">
              {filtered.map((p) => {
                const monthly = estimateMonthly(p.price, p.min_down_payment_pct, p.available_terms[0] ?? 6)
                return (
                  <Link key={p.id} href={`/products/${p.id}`} className="card overflow-hidden no-underline block">
                    <div className="relative h-44">
                      {p.image_url && <Image src={p.image_url} alt={p.name} fill className="object-cover" />}
                      <div className="absolute top-3 left-3">
                        <span className="font-mono text-xs px-2.5 py-1 rounded-lg"
                          style={{ background: 'rgba(255,255,255,0.9)', color: 'var(--blue-mid)', border: '1px solid var(--blue-bdr)', backdropFilter: 'blur(8px)' }}>
                          {p.merchants?.name ?? 'Partner'}
                        </span>
                      </div>
                      {p.stock_quantity !== null && p.stock_quantity <= 5 && (
                        <div className="absolute top-3 right-3">
                          <span className="font-mono text-xs px-2.5 py-1 rounded-lg" style={{ background: '#fff', color: '#b91c1c', border: '1px solid rgba(185,28,28,0.2)' }}>
                            {p.stock_quantity} left
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <h3 className="font-semibold mb-1 text-sm" style={{ color: 'var(--ink)' }}>{p.name}</h3>
                      <p className="text-xs leading-relaxed mb-4 line-clamp-2" style={{ color: 'var(--ink-3)' }}>{p.description}</p>
                      <div className="flex items-end justify-between">
                        <div>
                          <div className="font-serif text-xl" style={{ color: 'var(--ink)' }}>{PESO.format(p.price)}</div>
                          <div className="font-mono text-[11px]" style={{ color: 'var(--blue-mid)' }}>
                            as low as {PESO.format(monthly)}/mo
                          </div>
                        </div>
                        <span className="font-mono text-xs" style={{ color: 'var(--ink-4)' }}>→</span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}