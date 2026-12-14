'use strict';

const {getApps, initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {PROJECT, ORIGIN, emulatedTarget, makeSandbox} = require('./operations');

exports.sandbox = onCall({cors: [ORIGIN]}, async request => {
  if (!emulatedTarget(process.env) || request.rawRequest.get('origin') !== ORIGIN) {
    throw new HttpsError('failed-precondition', 'The isolated sandbox emulator is required.');
  }
  const app = getApps().find(app => app.name === PROJECT) ?? initializeApp({projectId: PROJECT}, PROJECT);
  return makeSandbox(getFirestore(app))(request.auth, request.data);
});
