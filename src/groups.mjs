// Start a new group only when a marker is clear of the existing groups.
// Input order stays stable as the map pans.
/** @param {{x:number,y:number,name:string}[]} points */
export function groups(points) {
  /** @type {{x:number,y:number,names:string[]}[]} */
  const result = [];
  for (const p of points) {
    const c = result.find((g) => Math.hypot(p.x - g.x, p.y - g.y) < 43);
    if (!c) result.push({ x: p.x, y: p.y, names: [p.name] });
    else {
      c.names.push(p.name);
      c.x += (p.x - c.x) / c.names.length;
      c.y += (p.y - c.y) / c.names.length;
    }
  }
  return result;
}
