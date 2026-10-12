export function AccountHero({ name, email, orderCount, addressCount }: { name: string; email: string; orderCount: number | null; addressCount: number }) {
  const initials = name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()
  return (
    <section className="account-hero">
      <div className="account-identity"><span>{initials}</span><div><h1>{name}</h1><p>{email}</p></div></div>
      <div className="account-stats"><div><strong>{orderCount ?? '—'}</strong><span>Orders</span></div><div><strong>—</strong><span>Saved items</span></div><div><strong>{addressCount}</strong><span>Addresses</span></div></div>
    </section>
  )
}
