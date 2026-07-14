  import { createServerClient } from '@supabase/ssr'
  import { NextResponse, type NextRequest } from 'next/server'

  export async function middleware(request: NextRequest) {
    let supabaseResponse = NextResponse.next({ request })

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            )
            supabaseResponse = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user } } = await supabase.auth.getUser()
    const path = request.nextUrl.pathname

    // Grouped route matchers
    const isAuthPage = path.startsWith('/login') || path.startsWith('/register') || path.startsWith('/auth')
    const isDashboard = path.startsWith('/dashboard')
    const isBorrowerArea = ['/home', '/profile', '/loans', '/apply', '/security'].some(p => path === p || path.startsWith(p + '/'))
    const isRoot = path === '/'

    // 1. Block unauthenticated users from protected routes (allow them on / and auth pages)
    if (!user && !isAuthPage && !isRoot) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    // 2. Route enforcement for authenticated users
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      const role = profile?.role || 'borrower'

      // If logged in, bounce them from the marketing page or auth pages to their home
    const unlockedForAuthCheck = request.cookies.get('session_unlocked')?.value === '1'
    const isLoginPage = path.startsWith('/login')

    if (isRoot || (isAuthPage && !(isLoginPage && role === 'borrower' && !unlockedForAuthCheck))) {
      const homePath = role === 'borrower' ? '/home' : '/dashboard'
      return NextResponse.redirect(new URL(homePath, request.url))
    }
      // Borrowers cannot access the staff dashboard
      if (role === 'borrower' && isDashboard) {
        return NextResponse.redirect(new URL('/home', request.url))
      }

      if ((role === 'staff' || role === 'a  dmin') && isBorrowerArea) {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      }

      // Quick-unlock gate: borrowers hitting their protected area need an
      // unlocked session (fresh password login, or a passed biometric/PIN check)
      if (role === 'borrower' && isBorrowerArea) {
        const unlocked = request.cookies.get('session_unlocked')?.value === '1'
        if (!unlocked) {
          return NextResponse.redirect(new URL('/login?locked=1', request.url))
        }
      }
    }

    return supabaseResponse
  }

  export const config = {
    matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
  }