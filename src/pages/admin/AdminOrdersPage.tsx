import { Download } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { adminApi } from '@/lib/admin-api'
import { formatPrice } from '@/lib/catalog-api'
import type { Order } from '@/lib/order-api'

const labels: Record<Order['status'], string> = { confirmed: 'New', processing: 'Being prepared', shipped: 'Out for delivery', delivered: 'Completed', cancelled: 'Cancelled' }

export function AdminOrdersPage() {
  const [searchParams] = useSearchParams()
  const [orders,setOrders]=useState<Order[]>([]); const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [filter,setFilter]=useState<'all'|Order['status']>('all')
  const [today] = useState(() => new Intl.DateTimeFormat('en-NG',{dateStyle:'full'}).format(new Date()))
  useEffect(()=>{let active=true;void adminApi.orders().then(r=>{if(active)setOrders(r.orders)}).catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Unable to load orders.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[])
  const counts=useMemo(()=>({confirmed:orders.filter(o=>o.status==='confirmed').length,processing:orders.filter(o=>o.status==='processing').length,shipped:orders.filter(o=>o.status==='shipped').length,delivered:orders.filter(o=>o.status==='delivered').length}),[orders])
  const query=(searchParams.get('q')??'').trim().toLowerCase()
  const visible=orders.filter(order=>(filter==='all'||order.status===filter)&&(!query||[order.order_number,order.customer_first_name,order.customer_last_name,order.customer_email,order.shipping_address.phone,labels[order.status]].some(value=>value?.toLowerCase().includes(query))))
  function exportCSV(){const rows=[['Order','Customer','Email','Items','Total','Payment','Status','Placed'],...visible.map(o=>[o.order_number,`${o.customer_first_name} ${o.customer_last_name}`,o.customer_email,String(o.item_count),String(o.total_minor),o.payment_status,o.status,o.placed_at])];const blob=new Blob([rows.map(r=>r.map(v=>`"${v.replaceAll('"','""')}"`).join(',')).join('\n')],{type:'text/csv'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='orders.csv';a.click();URL.revokeObjectURL(url)}
  return <main className="admin-page"><div className="admin-title"><div><h1>Orders</h1><p>{today} · All branches</p></div><button onClick={exportCSV}><Download/>Export</button></div>
    <div className="admin-stats"><button onClick={()=>setFilter('confirmed')}><span>New orders</span><strong>{counts.confirmed}</strong></button><button onClick={()=>setFilter('processing')}><span>Being prepared</span><strong>{counts.processing}</strong></button><button onClick={()=>setFilter('shipped')}><span>Out for delivery</span><strong>{counts.shipped}</strong></button><button onClick={()=>setFilter('delivered')}><span>Completed</span><strong>{counts.delivered}</strong></button></div>
    <section className="admin-table-card"><div className="admin-filters">{(['all','confirmed','processing','shipped','delivered','cancelled'] as const).map(value=><button className={filter===value?'active':''} onClick={()=>setFilter(value)} key={value}>{value==='all'?'All':labels[value]} ({value==='all'?orders.length:orders.filter(o=>o.status===value).length})</button>)}</div>
      {loading?<div className="admin-feedback">Loading orders…</div>:error?<div className="admin-feedback error">{error}</div>:visible.length===0?<div className="admin-feedback">No orders in this status.</div>:<div className="admin-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Placed</th></tr></thead><tbody>{visible.map(o=><tr key={o.id}><td><Link to={`/admin/orders/${o.id}`}>{o.order_number}</Link></td><td><strong>{o.customer_first_name} {o.customer_last_name}</strong><small>{o.shipping_address.phone||o.customer_email}</small></td><td>{o.item_count}</td><td><strong>{formatPrice(o.total_minor,o.currency)}</strong></td><td><span>{o.payment_method==='paystack'?'Paystack':'Cash'}</span><small className={o.payment_status}>{o.payment_status}</small></td><td><span className={`admin-status ${o.status}`}>{labels[o.status]}</span></td><td>{new Intl.DateTimeFormat('en-NG',{timeStyle:'short'}).format(new Date(o.placed_at))}</td></tr>)}</tbody></table></div>}
    </section></main>
}
