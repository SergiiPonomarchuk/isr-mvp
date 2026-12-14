'use strict';

(function () {
  const $ = id => document.getElementById(id);
  const mode = window.ISRSandboxMode;
  const status = message => {$('sandbox-status').textContent = message;};

  function renderPlaces() {
    $('places').replaceChildren(...mode.lookup($('place-search').value).map(place => {
      const item = document.createElement('li');
      item.textContent = place.onMap ? place.name : place.name + ' (outside the Bilim map)';
      return item;
    }));
  }

  let auth;
  let call;
  try {
    const config = mode.configFor(window.location.origin, firebase.apps);
    const app = firebase.initializeApp(config);
    auth = app.auth();
    auth.useEmulator('http://127.0.0.1:9109');
    const functions = app.functions();
    functions.useEmulator('127.0.0.1', 5019);
    call = functions.httpsCallable('sandbox');
  } catch (error) {
    status(error.message);
    return;
  }

  $('place-search').addEventListener('input', renderPlaces);
  renderPlaces();
  $('bilim-map').addEventListener('load', () => {$('bilim-map').hidden = false;});
  $('bilim-map').addEventListener('error', () => {$('map-status').hidden = false;});
  $('bilim-map').src = mode.image;

  const topicId = 'd2-bilim';
  let adoption = null;
  let next = null;
  let profiles = new Map();
  let busy = false;
  let pending = null;

  async function request(command, fields = {}) {
    return (await call({command, ...fields})).data;
  }

  function showAdoption() {
    $('adopt-form').hidden = Boolean(adoption);
    $('adoption').hidden = !adoption;
    $('discussion-panel').hidden = !adoption;
    $('adopted-profile').textContent = adoption ? 'Acting as ' + adoption.displayName : '';
    $('send-form').hidden = true;
    $('messages').replaceChildren();
  }

  async function list(after) {
    const result = await request('profiles', after ? {after} : {});
    next = result.next;
    if (!after) profiles = new Map();
    $('profiles').replaceChildren(...result.profiles.map(profile => {
      profiles.set(profile.id, profile.displayName);
      const option = document.createElement('option');
      option.value = profile.id;
      option.disabled = !profile.available;
      option.textContent = profile.displayName + (profile.available ? '' : ' (adopted)');
      return option;
    }));
    $('profile-more').hidden = !next;
  }

  async function openDiscussion() {
    if (!adoption) return;
    const result = await request('discussion', {topicId, leaseId: adoption.leaseId});
    $('discussion-title').textContent = result.title;
    $('messages').replaceChildren(...result.messages.map(message => {
      const item = document.createElement('li');
      item.textContent = (String(message.uid) === adoption.profileId ? adoption.displayName
        : profiles.get(String(message.uid)) ?? 'Profile ' + message.uid) + ': ' + message.text;
      return item;
    }));
    $('send-form').hidden = false;
  }

  async function act(work) {
    if (busy) return;
    busy = true;
    try {
      await work();
      status(adoption ? 'Profile adopted.' : auth.currentUser ? 'Choose a synthetic profile.' : 'Sign in to adopt a profile.');
    } catch (error) {
      status(error.message ?? 'Sandbox request failed.');
    } finally {
      busy = false;
    }
  }

  async function release() {
    if (!adoption) return;
    await request('release', {leaseId: adoption.leaseId});
    adoption = null;
    pending = null;
    $('message-text').value = '';
    showAdoption();
  }

  $('signin').onclick = () => act(() => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));
  $('signout').onclick = () => act(async () => {
    try {
      await release();
    } finally {
      await auth.signOut();
    }
  });
  $('profile-more').onclick = () => act(() => list(next));
  $('release').onclick = () => act(async () => {await release(); await list();});
  $('refresh').onclick = () => act(openDiscussion);
  $('adopt-form').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      adoption = await request('adopt', {profileId: $('profiles').value});
      showAdoption();
      await openDiscussion();
    });
  };
  $('send-form').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      if (!adoption) return;
      const text = $('message-text').value.trim();
      if (!text) return;
      if (pending?.text !== text || pending?.leaseId !== adoption.leaseId) {
        pending = {text, operationId: crypto.randomUUID(), leaseId: adoption.leaseId, topicId};
      }
      await request('send', pending);
      pending = null;
      $('message-text').value = '';
      await openDiscussion();
    });
  };

  auth.onAuthStateChanged(async user => {
    adoption = null;
    pending = null;
    profiles.clear();
    showAdoption();
    $('signin').hidden = Boolean(user);
    $('signout').hidden = !user;
    $('profile-panel').hidden = !user;
    try {
      if (!user) {
        status('Sign in to adopt a profile.');
        return;
      }
      await list();
      adoption = (await request('session')).adoption;
      showAdoption();
      status(adoption ? 'Profile adopted.' : 'Choose a synthetic profile.');
      if (adoption) await openDiscussion();
    } catch (error) {
      status(error.message);
    }
  });

  window.setInterval(() => {
    if (document.hidden || !adoption) return;
    act(async () => {
      try {
        const renewed = await request('renew', {leaseId: adoption.leaseId});
        adoption = {...adoption, ...renewed};
      } catch (error) {
        if (error.code === 'functions/failed-precondition') {
          adoption = null;
          pending = null;
          showAdoption();
          await list();
        }
        throw error;
      }
    });
  }, 10 * 60 * 1000);
}());
