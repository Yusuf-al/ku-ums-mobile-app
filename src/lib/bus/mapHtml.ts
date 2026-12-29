import { CAMPUS_CENTER, type MapPoint } from "./rules";

/**
 * The map is Leaflet with OpenStreetMap tiles inside a WebView: it needs no API key and looks the
 * same on Android and iOS. The two files are loaded from unpkg with their integrity hashes (the
 * hashes are those of leaflet@1.9.4 on npm), so a changed file is refused.
 */
const LEAFLET = "https://unpkg.com/leaflet@1.9.4/dist";
const CSS_HASH = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
const JS_HASH = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";

export const FRESHNESS_COLOR = { live: "#16a34a", stale: "#d97706" } as const;

export function buildMapHtml(): string {
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${LEAFLET}/leaflet.css" integrity="${CSS_HASH}" crossorigin="">
<style>
  html, body, #map { height: 100%; margin: 0; background: #e5e7eb; }
  .pin { display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); width: 80px; }
  .pin .tag { background: #fff; color: #0f172a; font: 700 11px/1 sans-serif; padding: 3px 6px; border-radius: 6px; border: 2px solid var(--c); box-shadow: 0 1px 3px rgba(0,0,0,.35); white-space: nowrap; }
  .pin .dot { margin-top: 2px; width: 18px; height: 18px; border-radius: 50%; background: var(--c); border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.5); position: relative; }
  .pin .dir { position: absolute; left: 50%; top: 50%; width: 0; height: 0; margin: -17px 0 0 -5px; border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 9px solid var(--c); transform-origin: 5px 17px; }
  .pin.selected .dot { width: 22px; height: 22px; }
</style>
</head><body>
<div id="map"></div>
<script src="${LEAFLET}/leaflet.js" integrity="${JS_HASH}" crossorigin=""></script>
<script>
(function () {
  function send(message) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message); }
  if (!window.L) { send("error"); return; }

  var map = L.map("map", { zoomControl: true }).setView([${CAMPUS_CENTER.latitude}, ${CAMPUS_CENTER.longitude}], 15);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  var markers = {};
  var fitted = false;
  var COLORS = ${JSON.stringify(FRESHNESS_COLOR)};

  function makeIcon(point) {
    var root = document.createElement("div");
    root.className = "pin";
    var tag = document.createElement("div");
    tag.className = "tag";
    tag.textContent = point.label;
    var dot = document.createElement("div");
    dot.className = "dot";
    var dir = document.createElement("div");
    dir.className = "dir";
    dot.appendChild(dir);
    root.appendChild(tag);
    root.appendChild(dot);
    return root;
  }

  function paint(marker, point, selected) {
    var root = marker.getElement();
    if (!root) return;
    var pin = root.querySelector(".pin");
    pin.style.setProperty("--c", COLORS[point.freshness] || COLORS.stale);
    pin.className = selected ? "pin selected" : "pin";
    pin.querySelector(".tag").textContent = point.label;
    var dir = pin.querySelector(".dir");
    if (typeof point.heading === "number") { dir.style.display = "block"; dir.style.transform = "rotate(" + point.heading + "deg)"; }
    else { dir.style.display = "none"; }
  }

  window.__setPoints = function (points, selectedId, follow) {
    var seen = {};
    points.forEach(function (point) {
      seen[point.id] = true;
      var latlng = [point.latitude, point.longitude];
      var marker = markers[point.id];
      if (!marker) {
        marker = L.marker(latlng, {
          icon: L.divIcon({ className: "", html: makeIcon(point), iconSize: [0, 0] }),
          keyboard: false
        }).addTo(map);
        markers[point.id] = marker;
      } else {
        marker.setLatLng(latlng);
      }
      paint(marker, point, point.id === selectedId);
    });
    Object.keys(markers).forEach(function (id) {
      if (!seen[id]) { map.removeLayer(markers[id]); delete markers[id]; }
    });

    var selected = points.filter(function (p) { return p.id === selectedId; })[0];
    if (selected && (follow || !fitted)) {
      map.setView([selected.latitude, selected.longitude], Math.max(map.getZoom(), 16), { animate: fitted });
      fitted = true;
    } else if (!fitted && points.length === 1) {
      map.setView([points[0].latitude, points[0].longitude], 16);
      fitted = true;
    } else if (!fitted && points.length > 1) {
      map.fitBounds(points.map(function (p) { return [p.latitude, p.longitude]; }), { padding: [60, 60], maxZoom: 16 });
      fitted = true;
    }
  };

  send("ready");
})();
</script>
</body></html>`;
}

/**
 * The script that moves the markers. The data is JSON inside a JavaScript call, with the characters
 * that could end a script or a line escaped, so a strange Bus ID cannot run code in the map.
 */
export function buildPointsScript(points: MapPoint[], selectedId: string | null, follow: boolean): string {
  const json = JSON.stringify(points)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `window.__setPoints && window.__setPoints(${json}, ${JSON.stringify(selectedId)}, ${follow ? "true" : "false"}); true;`;
}
