import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function QrCode({
  value,
  size = 220,
  label,
}: {
  value: string
  size?: number
  label: string
}) {
  const [svg, setSvg] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#3a0d0a', light: '#fdf6e3' },
    })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(null))
    return () => {
      alive = false
    }
  }, [value])
  return (
    <div
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className="rounded-lg border-4 border-primary bg-[#fdf6e3] p-1 shadow-[0_4px_0_var(--gold-deep)] [&_svg]:h-full [&_svg]:w-full"
      // QR SVG is generated locally from our own URL; no user HTML.
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  )
}
