import { revalidateTag } from 'next/cache'
import type { NextRequest } from 'next/server'
import { TOKEN_COOKIE } from '../../../features/auth/session'
import { env } from '../../../shared/config/env'

// BFF (Backend For Frontend): trình duyệt gọi /api/... CÙNG origin với trang,
// route này gắn token lấy từ cookie httpOnly rồi chuyển tiếp tới EduHub API.
// Nhờ vậy cookie là first-party, token không bao giờ lộ ra JavaScript.
async function proxyToApi(request: NextRequest, ctx: RouteContext<'/api/[...path]'>) {
  const { path } = await ctx.params
  if (path[0] === 'auth') {
    return Response.json({ status: 404, title: 'Not Found' }, { status: 404 })
  }

  const target = new URL(`/api/${path.join('/')}`, env.API_URL)
  target.search = request.nextUrl.search

  const headers = new Headers()
  const accept = request.headers.get('accept')
  if (accept) headers.set('Accept', accept)
  const contentType = request.headers.get('content-type')
  if (contentType) headers.set('Content-Type', contentType)

  const token = request.cookies.get(TOKEN_COOKIE)?.value
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const body = request.method === 'POST' || request.method === 'PUT' ? await request.text() : undefined

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
    })
  } catch {
    return Response.json({ status: 503, title: 'Không kết nối được máy chủ API.' }, { status: 503 })
  }

  if (upstream.ok && request.method !== 'GET' && path[0] === 'registrations') {
    revalidateTag('events', { expire: 0 })
  }

  if (upstream.status === 204) {
    return new Response(null, { status: 204 })
  }

  const resHeaders = new Headers()
  const resType = upstream.headers.get('content-type')
  if (resType) resHeaders.set('Content-Type', resType)

  return new Response(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: resHeaders,
  })
}

export const GET = proxyToApi
export const POST = proxyToApi
export const PUT = proxyToApi
export const DELETE = proxyToApi
