// El símbolo de la app: un cuenco con la lista del menú encima en lugar del vapor.
// Es el mismo dibujo que public/favicon.svg y los iconos de instalación.
export function Logo({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <path d="M30 20H70M36 32H64" stroke="#e8c33a" strokeWidth="7" strokeLinecap="round" />
      <path d="M12 45H88A38 38 0 0 1 12 45Z" fill="#2f8a4e" />
      <path d="M38 82H62L60 88H40Z" fill="#15372a" />
      <path d="M12 45H88" stroke="#15372a" strokeWidth="6" strokeLinecap="round" />
    </svg>
  )
}
