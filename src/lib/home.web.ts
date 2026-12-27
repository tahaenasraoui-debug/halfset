/**
 * Safari deletes what a website saved after seven days without a visit, except for sites on the home screen (webkit.org/tracking-prevention).
 * Every browser on an iPhone is Safari inside. iPads say they are a Mac, but Macs have no touch screen.
 */
export const needsHome = (): boolean => {
  const n = navigator as Navigator & { standalone?: boolean };
  return (/iPhone|iPad|iPod/.test(n.userAgent) || (/Mac/.test(n.userAgent) && n.maxTouchPoints > 1)) && !n.standalone && !matchMedia('(display-mode: standalone)').matches;
};
