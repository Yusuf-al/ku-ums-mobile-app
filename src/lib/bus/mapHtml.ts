import { BUS_PIN_ICON, BUS_TOP_ICON } from "./busIcons";
import { CAMPUS_CENTER, type MapPoint, type MyLocation } from "./rules";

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
  .bus { position: absolute; width: 60px; height: 60px; left: -30px; top: -30px; }
  .bus img { position: absolute; left: 0; top: 0; width: 60px; height: 60px; filter: drop-shadow(0 1px 2px rgba(0,0,0,.45)); }
  .bus .pin { top: -28px; display: none; }
  .bus.nodir .top { display: none; }
  .bus.nodir .pin { display: block; }
  .bus.stale img { opacity: .55; }
  .bus.selected { z-index: 2; }
  .bus .tag { position: absolute; left: 50%; top: 62px; transform: translateX(-50%); background: #fff; color: #0f172a; font: 700 11px/1 sans-serif; padding: 3px 6px; border-radius: 6px; border: 2px solid var(--c); box-shadow: 0 1px 3px rgba(0,0,0,.35); white-space: nowrap; }
  .bus.nodir .tag { top: 34px; }
  .me { position: absolute; left: -9px; top: -9px; width: 12px; height: 12px; border-radius: 50%; background: #1a73e8; border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.5); }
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

  var buses = {};
  var fitted = false;
  var following = null;
  var COLORS = ${JSON.stringify(FRESHNESS_COLOR)};

  // Do not fight the fingers of someone who is zooming
  var zooming = false;
  map.on("zoomstart", function () { zooming = true; });
  map.on("zoomend", function () { zooming = false; });

  function image(className, src) {
    var img = document.createElement("img");
    img.className = className;
    img.src = src;
    img.alt = "";
    return img;
  }

  function makeIcon() {
    var root = document.createElement("div");
    root.appendChild(image("top", "${BUS_TOP_ICON}"));
    root.appendChild(image("pin", "${BUS_PIN_ICON}"));
    var tag = document.createElement("div");
    tag.className = "tag";
    root.appendChild(tag);
    return root;
  }

  function paint(bus, point, selected) {
    bus.root.className = "bus" + (point.freshness === "live" ? "" : " stale") + (bus.angle === null ? " nodir" : "") + (selected ? " selected" : "");
    bus.root.style.setProperty("--c", COLORS[point.freshness] || COLORS.stale);
    bus.root.querySelector(".tag").textContent = point.label;
  }

  function place(bus, lat, lng, angle) {
    bus.lat = lat;
    bus.lng = lng;
    bus.marker.setLatLng([lat, lng]);
    if (angle !== null) {
      bus.angle = angle;
      bus.root.querySelector(".top").style.transform = "rotate(" + angle + "deg)";
    }
    if (following === bus.id && !zooming) map.setView([lat, lng], map.getZoom(), { animate: false });
  }

  // Glides from where the bus is drawn to its new position, in about the time between two positions.
  var MIN_GLIDE = 800, MAX_GLIDE = 6000, JUMP_METRES = 400;
  function moveTo(bus, point) {
    var heading = typeof point.heading === "number" ? point.heading : null;
    if (bus.target && bus.target.lat === point.latitude && bus.target.lng === point.longitude && bus.target.heading === heading) return;
    var now = performance.now();
    var gap = now - bus.changedAt;
    bus.changedAt = now;
    bus.target = { lat: point.latitude, lng: point.longitude, heading: heading };

    // The short way round: from 350 to 10 degrees is 20 to the right
    var fromAngle = bus.angle;
    var turn = heading === null || fromAngle === null ? 0 : ((heading - fromAngle) % 360 + 540) % 360 - 180;
    var far = map.distance([bus.lat, bus.lng], [point.latitude, point.longitude]) > JUMP_METRES;
    if (far || gap > 30000) {
      bus.glide = null;
      place(bus, point.latitude, point.longitude, heading === null ? fromAngle : heading);
      return;
    }
    bus.glide = {
      start: now, time: Math.min(MAX_GLIDE, Math.max(MIN_GLIDE, gap)),
      lat: bus.lat, lng: bus.lng, toLat: point.latitude, toLng: point.longitude,
      angle: fromAngle === null ? heading : fromAngle, turn: turn
    };
    if (!running) { running = true; requestAnimationFrame(step); }
  }

  var running = false;
  function step(now) {
    var busy = false;
    Object.keys(buses).forEach(function (id) {
      var bus = buses[id], g = bus.glide;
      if (!g) return;
      var t = Math.min(1, Math.max(0, (now - g.start) / g.time));
      // The turn is done early, like a real bus that then drives straight on
      var r = Math.min(1, Math.max(0, (now - g.start) / Math.min(700, g.time)));
      place(bus, g.lat + (g.toLat - g.lat) * t, g.lng + (g.toLng - g.lng) * t, g.angle === null ? null : g.angle + g.turn * r);
      if (t < 1) busy = true; else bus.glide = null;
    });
    running = busy;
    if (busy) requestAnimationFrame(step);
  }

  window.__setPoints = function (points, selectedId, follow) {
    var seen = {};
    points.forEach(function (point) {
      seen[point.id] = true;
      var bus = buses[point.id];
      if (!bus) {
        var root = makeIcon();
        var heading = typeof point.heading === "number" ? point.heading : null;
        bus = buses[point.id] = {
          id: point.id, root: root, angle: null, glide: null, changedAt: performance.now(),
          target: { lat: point.latitude, lng: point.longitude, heading: heading },
          marker: L.marker([point.latitude, point.longitude], {
            icon: L.divIcon({ className: "", html: root, iconSize: [0, 0] }), keyboard: false, interactive: false
          }).addTo(map)
        };
        place(bus, point.latitude, point.longitude, heading);
      } else {
        moveTo(bus, point);
      }
      paint(bus, point, point.id === selectedId);
    });
    Object.keys(buses).forEach(function (id) {
      if (!seen[id]) { map.removeLayer(buses[id].marker); delete buses[id]; }
    });

    var selected = selectedId ? buses[selectedId] : null;
    var wasFollowing = following;
    following = selected && follow ? selected.id : null;
    if (selected && ((following && !wasFollowing) || !fitted)) {
      map.setView([selected.lat, selected.lng], Math.max(map.getZoom(), 16), { animate: false });
      fitted = true;
    } else if (!fitted && points.length) {
      showAll();
    }
  };

  var me = null, circle = null, centreOnMe = false;
  window.__setMe = function (location) {
    if (!location) return;
    var at = [location.latitude, location.longitude];
    if (!me) {
      var dot = document.createElement("div");
      dot.className = "me";
      circle = L.circle(at, { radius: 0, stroke: false, fillColor: "#1a73e8", fillOpacity: 0.15, interactive: false }).addTo(map);
      me = L.marker(at, { icon: L.divIcon({ className: "", html: dot, iconSize: [0, 0] }), keyboard: false, interactive: false, zIndexOffset: -1000 }).addTo(map);
    }
    me.setLatLng(at);
    circle.setLatLng(at);
    circle.setRadius(typeof location.accuracy === "number" ? Math.min(location.accuracy, 2000) : 0);
    if (centreOnMe) { centreOnMe = false; showMe(); }
  };

  function showMe() {
    following = null;
    fitted = true;
    if (me) map.setView(me.getLatLng(), Math.max(map.getZoom(), 16));
    else centreOnMe = true; // as soon as the first position is there
  }

  function showAll() {
    var places = Object.keys(buses).map(function (id) { return [buses[id].lat, buses[id].lng]; });
    if (me) places.push(me.getLatLng());
    if (!places.length) return;
    following = null;
    fitted = true;
    map.fitBounds(places, { padding: [60, 60], maxZoom: 16 });
  }
  window.__showMe = showMe;
  window.__showAll = showAll;

  // The user looks around: stop pulling the map back to the bus
  map.on("dragstart", function () { centreOnMe = false; if (following) { following = null; send("moved"); } });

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

/** Moves the blue dot. The numbers come from the phone itself. */
export function buildMeScript(location: MyLocation | null): string {
  return `window.__setMe && window.__setMe(${JSON.stringify(location)}); true;`;
}

export const SHOW_ME_SCRIPT = "window.__showMe && window.__showMe(); true;";
export const SHOW_ALL_SCRIPT = "window.__showAll && window.__showAll(); true;";
