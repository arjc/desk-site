export function getSmallViewportHeight() {
  const height = Number.parseFloat(window.getComputedStyle(document.body).minHeight)
  return Number.isFinite(height) && height > 0 ? height : window.innerHeight
}
