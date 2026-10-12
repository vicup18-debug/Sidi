export function PersonalDetailsCard({ name, email }: { name: string; email: string }) {
  return (
    <section className="account-card personal-details-card" id="personal-details">
      <form>
        <div className="account-section-heading"><div><h2>Personal details</h2><p>Loaded from your account.</p></div></div>
        <div className="personal-fields">
          <label><span>Full name</span><input value={name} readOnly /></label>
          <label><span>Phone number</span><input value="" placeholder="Not available" readOnly /></label>
          <label><span>Email address</span><input type="email" value={email} readOnly /></label>
          <label><span>Password</span><input value="" placeholder="Managed securely" readOnly /></label>
        </div>
      </form>
    </section>
  )
}
