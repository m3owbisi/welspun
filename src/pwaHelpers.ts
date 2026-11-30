export function isFullscreenSupported(
  doc: { fullscreenEnabled?: boolean } | undefined = typeof document !== "undefined"
    ? document
    : undefined
): boolean {
  return Boolean(doc?.fullscreenEnabled);
}

export function shouldShowRotatePrompt(width: number, height: number): boolean {
  return width < 768 && height > width;
}

export function requestAppFullscreen(): void {
  if (typeof document === "undefined") return;
  if (!isFullscreenSupported(document) || document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => undefined);
}
