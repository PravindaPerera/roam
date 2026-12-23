import { geoDistance, geoInterpolate } from "d3-geo";

export function visible(center, point) {
  return geoDistance(center, point) < Math.PI / 2;
}

// Great-circle motion avoids the long way round near the international date line.
export function flight(from, to, start, end) {
  const arc = geoInterpolate(from, to);
  const cruise = Math.min(start, end, 1 + 0.65 / Math.max(0.001, arc.distance));
  const log = (a, b, t) => a * Math.pow(b / a, t);
  return (progress) => {
    const ease = (t) => t * t * (3 - 2 * t);
    if (arc.distance < 1e-8) return { center: to, zoom: log(start, end, ease(progress)) };
    const center = arc(ease(progress));
    const zoom =
      progress < 0.5
        ? log(start, cruise, ease(progress * 2))
        : log(cruise, end, ease(progress * 2 - 1));
    return { center, zoom };
  };
}
