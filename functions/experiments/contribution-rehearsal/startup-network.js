"use strict";

// Only the Firebase launcher uses these ports. The server separately permits
// only the Firestore connection.
const allowed = new Set([8080, 44914, 45914, 9174]);
const net = require("node:net");
const original = net.Socket.prototype.connect;
function refuse() { throw new Error("rehearsal_startup_network_refused"); }
function check(host, port) { if (host !== "127.0.0.1" || !allowed.has(Number(port))) refuse(); }
net.Socket.prototype.connect = function (...args) {
  const value = Array.isArray(args[0]) ? args[0][0] : args[0];
  check(typeof value === "object" ? value.host : args[1], typeof value === "object" ? value.port : value);
  return original.apply(this, args);
};
require("node:tls").connect = refuse;
require("../contribution-voting/loopback-lookup").install();
require("node:dgram").createSocket = refuse;
const fetch = globalThis.fetch;
if (fetch) globalThis.fetch = (input, ...args) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.protocol !== "http:") refuse();
  check(url.hostname, url.port);
  return fetch(input, ...args);
};