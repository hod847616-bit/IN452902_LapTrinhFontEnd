import { Navigate, Outlet, useLocation } from 'react-router'
import { ErrorState } from '../../../shared/ui/ErrorState'
import { Spinner } from '../../../shared/ui/Spinner'
import { useSessionRestore } from '../hooks/use-auth'
import type { Role } from '../model/member'
import { useAuthStore } from '../store'

export function ProtectedRoute({ role }: { role?: Role }) {
  const location = useLocation()
  const session = useSessionRestore()
  const member = useAuthStore((s) => s.member)

  if (!member && session.isPending) {
    return <Spinner label="Đang kiểm tra đăng nhập…" />
  }

  if (!member) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }

  if (role && member.role !== role) {
    return <ErrorState error={new Error('Bạn không có quyền vào trang này.')} />
  }

  return <Outlet />
}
