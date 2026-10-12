import storeLogo from '../../../sidi&sons-logo.svg'

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <img
      className={`brand ${footer ? 'brand--footer' : ''}`}
      src={storeLogo}
      alt="Sidi and Sons Supermarket"
    />
  )
}
