"use strict";
const no=()=>{throw Error('assessment_network_refused');};require('node:net').Socket.prototype.connect=no;require('node:tls').connect=no;require('node:dgram').createSocket=no;globalThis.fetch=no;
