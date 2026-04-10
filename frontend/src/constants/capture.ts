/** Must match Playwright context viewport in backend `scraper.ts` — regions use this coordinate space. */
export const CAPTURE_VIEWPORT = { width: 1280, height: 800 } as const;
export const CAPTURE_ASPECT_RATIO = CAPTURE_VIEWPORT.width / CAPTURE_VIEWPORT.height;
