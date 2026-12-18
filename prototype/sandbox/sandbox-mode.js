(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ISRSandboxMode = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const origin = 'http://127.0.0.1:5018';
  const projectId = 'demo-isr-sandbox';
  const image = '/image/bilim.jpg';
  const places = Object.freeze([
    Object.freeze({name: 'Bilim', onMap: true}),
    Object.freeze({name: 'Andim', onMap: false})
  ]);

  function configFor(actualOrigin, existingApps) {
    if (actualOrigin !== origin || existingApps.length) {
      throw new Error('Open the isolated sandbox emulator at 127.0.0.1:5018.');
    }
    return {projectId, apiKey: 'demo-sandbox-no-real-key', authDomain: '127.0.0.1'};
  }

  function lookup(query) {
    const prefix = query.trim().toLowerCase();
    return places.filter(place => place.name.toLowerCase().startsWith(prefix));
  }

  function pin(place, bounds) {
    if (place?.name !== 'Bilim' || !Number.isFinite(place.lat) || !Number.isFinite(place.lng) || !bounds) {
      return null;
    }
    const {north, south, west, east} = bounds;
    if (![north, south, west, east].every(Number.isFinite) || north <= south || east <= west
      || place.lat < south || place.lat > north || place.lng < west || place.lng > east) return null;
    return {x: (place.lng - west) / (east - west), y: (north - place.lat) / (north - south)};
  }

  // Similarity fit against the supplied Bilim road network. See D2-sandbox-access.
  const map = Object.freeze({width: 5942, height: 2591, pixelsPerKm: 936.51});
  function mapLocation(x, y) {
    if (![x, y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return null;
    const dx = (x * map.width - 3314.69) * 1000 / map.pixelsPerKm;
    const dy = (y * map.height - 1213.36) * 1000 / map.pixelsPerKm;
    const cos = Math.cos(0.349933), sin = Math.sin(0.349933);
    return [47.595 - (dy * cos - dx * sin) / 111195, 7.62 + (dx * cos + dy * sin) / 74985];
  }

  return {origin, projectId, image, configFor, lookup, pin, map, mapLocation};
}));
