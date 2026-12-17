// The computer may have several cameras (built-in, phone as webcam, USB webcam). The station uses the USB webcam.
const NOT_STATION = /facetime|macbook|built-?in|integrated|iphone|ipad|continuity|desk view|obs|virtual/i
const STATION = /logitech|c270|c920|usb|webcam|uvc/i
export function preferCamera(devices) {
  const list = (devices || []).filter((d) => d.kind === 'videoinput' || d.kind == null)
  return list.find((d) => STATION.test(d.label || '') && !NOT_STATION.test(d.label || '')) || list.find((d) => !NOT_STATION.test(d.label || '')) || list[0] || null
}
export const camLabel = (d, i) => (d.label && d.label.trim()) || `Camera ${i + 1}`
