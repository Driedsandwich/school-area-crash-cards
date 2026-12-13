const W = 720;
const H = 388;
const DEG = Math.PI / 180;
const EARTH_RADIUS_M = 6_371_008.8;
const fixed = value => Number(value.toFixed(1));

export const xml = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[char]);

function bounds(polygons) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [outer] of polygons) {
    for (const [lon, lat] of outer) {
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
  }
  return { west, south, east, north };
}

export function makeMap({ areas, area, points = [], selectedId }) {
  const width = area ? W : 480;
  const outline = area?.polygons;
  const base = bounds(outline ?? areas.flatMap(item => item.geometry.coordinates));
  const centerX = (base.west + base.east) / 2;
  const centerY = (base.south + base.north) / 2;
  const lonFactor = Math.cos(centerY * DEG);
  const scale = Math.min((width - 100) / Math.max(1e-8, (base.east - base.west) * lonFactor),
    (area ? 308 : 344) / Math.max(1e-8, base.north - base.south));
  const project = ([lon, lat]) => [fixed(width / 2 + (lon - centerX) * lonFactor * scale), fixed(H / 2 - (lat - centerY) * scale)];
  const viewport = {
    west: centerX - width / (2 * scale * lonFactor), east: centerX + width / (2 * scale * lonFactor),
    south: centerY - H / (2 * scale), north: centerY + H / (2 * scale),
  };
  function path(polygons) {
    return polygons.map(poly => poly.map(ring => {
      const coordinates = ring.map(position => project(position).join(','));
      return `M${coordinates.join('L')}Z`;
    }).join('')).join('');
  }
  const context = areas.filter(item => item.area_id !== area?.area_id).flatMap(item => {
    const polygons = item.geometry.coordinates.filter(poly => {
      const box = bounds([poly]);
      return box.east >= viewport.west && box.west <= viewport.east && box.north >= viewport.south && box.south <= viewport.north;
    });
    return polygons.length ? [path(polygons)] : [];
  });
  const maxMeters = 128 * EARTH_RADIUS_M * DEG / scale;
  const magnitude = 10 ** Math.floor(Math.log10(maxMeters));
  const meters = [5, 2, 1].map(step => step * magnitude).find(step => step <= maxMeters);
  const scaleWidth = fixed(meters * scale / (EARTH_RADIUS_M * DEG));
  return {
    width, height: H, context, outline: outline ? path(outline) : '',
    points: points.filter(point => point.lat !== null && point.lon !== null).map(point => {
      const [x, y] = project([point.lon, point.lat]);
      return { x, y, id: point.crash_id, active: point.crash_id === selectedId };
    }),
    scaleWidth, scaleLabel: meters >= 1000 ? `${meters / 1000} km` : `${meters} m`,
  };
}

export function mapContent(map) {
  const north = map.width - 45;
  return `<rect class="map-background" width="${map.width}" height="${map.height}"/>
    <g fill-rule="evenodd">${map.context.map(path => `<path class="map-context" d="${path}"/>`).join('')}
    ${map.outline ? `<path class="map-outline" d="${map.outline}"/>` : ''}</g>
    <g class="map-points">${map.points.map(({ x, y, id, active }) => `
      ${active ? `<circle class="map-selection" cx="${x}" cy="${y}" r="13"/>` : ''}
      <circle class="map-point" cx="${x}" cy="${y}" r="6" data-crash-id="${xml(id)}"/>`).join('')}</g>
    <g class="map-instruments" aria-hidden="true">
      <rect class="map-key" x="${north - 25}" y="15" width="50" height="64" rx="8"/>
      <text x="${north}" y="39" text-anchor="middle">N</text>
      <path d="M${north} 47l-8 19 8-4 8 4z"/>
      <rect class="map-key" x="17" y="326" width="${Math.max(86, map.scaleWidth + 23)}" height="47" rx="7"/>
      <text x="28" y="348">${map.scaleLabel}</text>
      <path class="map-scale" d="M28 354v6h${map.scaleWidth}v-6"/>
    </g>`;
}

export function drawMap(svg, map, label) {
  svg.setAttribute('viewBox', `0 0 ${map.width} ${map.height}`);
  svg.setAttribute('aria-label', label);
  svg.innerHTML = mapContent(map);
}
