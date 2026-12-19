import { useParams } from 'react-router-dom'
import { TenantProvider } from '@/contexts/TenantContext'
import { CustomerLayout } from '@/components/customer/CustomerLayout'

export function CustomerShell() {
  const { slug } = useParams()

  return (
    <TenantProvider slug={slug}>
      <CustomerLayout />
    </TenantProvider>
  )
}
