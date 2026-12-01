"use strict";
// Numeric loopback resolution is a local identity operation, not a DNS query.
function refuse() { throw new Error('contribution_dns_refused'); }
function lookup(host, options, callback) {
  if (host !== '127.0.0.1') refuse();
  if (typeof options === 'function') { callback = options; options = {}; }
  if (typeof callback !== 'function') throw new Error('contribution_dns_callback');
  const all = options && typeof options === 'object' && options.all;
  process.nextTick(() => all
    ? callback(null, [{address: '127.0.0.1', family: 4}])
    : callback(null, '127.0.0.1', 4));
}
function guardedResolver(Native) {
  return class extends Native {
    constructor(...args) {
      super(...args);
      for (let proto = Native.prototype; proto && proto !== Object.prototype;
        proto = Object.getPrototypeOf(proto)) {
        for (const name of Object.getOwnPropertyNames(proto)) {
          if (name.startsWith('resolve') || name === 'reverse') this[name] = refuse;
        }
      }
    }
  };
}
function install() {
  const dns = require('node:dns');
  dns.lookup = lookup;
  dns.promises.lookup = async (host, options = {}) => {
    if (host !== '127.0.0.1') refuse();
    return options.all ? [{address: '127.0.0.1', family: 4}]
      : {address: '127.0.0.1', family: 4};
  };
  for (const api of [dns, dns.promises]) {
    for (const name of Object.keys(api)) {
      if (name.startsWith('resolve') || name === 'reverse' || name === 'lookupService')
        api[name] = refuse;
    }
    api.Resolver = guardedResolver(api.Resolver);
  }
}
module.exports = {install, lookup};
