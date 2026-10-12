export function CatalogFeedback({ loading, error, onRetry }: { loading: boolean; error: string; onRetry: () => void }) {
  if (loading) return <div className="catalog-feedback" aria-live="polite">Loading products…</div>
  if (error) return <div className="catalog-feedback catalog-error" role="alert"><span>{error}</span><button onClick={onRetry}>Try again</button></div>
  return null
}
