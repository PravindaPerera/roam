import { geoNaturalEarth1, geoPath } from "d3-geo";

// Keep coastlines, labels and places in the same coordinate system at every zoom.
export const sphere = { type: /** @type {const} */ ("Sphere") };
const projection = geoNaturalEarth1().precision(0.01).fitWidth(360, sphere);
export const path = geoPath(projection);
export const [, [width, height]] = path.bounds(sphere);

/** @param {number} lng @param {number} lat */
export function project(lng, lat) {
  const point = projection([lng, lat]);
  if (!point) throw new RangeError("Could not project location");
  return point;
}
