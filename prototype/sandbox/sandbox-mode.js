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

  return {origin, projectId, image, configFor, lookup, pin};
}));
