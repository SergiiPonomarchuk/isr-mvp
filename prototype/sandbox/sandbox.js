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

  let topics = new Map();
  let more = null;
  let filter = {};
  let epoch = 0;
  let adoption = null;
  let next = null;
  let profiles = new Map();
  let busy = false;
  let pending = null;

  async function request(command, fields = {}) {
    const started = epoch;
    const result = await call({command, ...fields});
    if (epoch !== started) throw new Error('The account changed. Please try again.');
    return result.data;
  }

  function showAdoption() {
    $('profile-picker').hidden = Boolean(adoption);
    $('adoption').hidden = !adoption;
    $('discussion-panel').hidden = !adoption;
    $('adopted-profile').textContent = adoption ? 'Acting as ' + adoption.displayName : '';
    $('send-form').hidden = true;
    topics.clear();
    $('topics').replaceChildren();
    $('topics').hidden = true;
    $('history-status').textContent = '';
    $('action-count').textContent = '';
    $('action-list').open = false;
    $('actions').replaceChildren();
    $('topic-title').textContent = '';
    $('refresh').hidden = true;
    $('message-more').hidden = true;
    $('message-text').value = '';
    $('messages').replaceChildren();
  }

  async function list(after) {
    if (!after) filter = {search: $('search').value.trim(), membersOnly: $('members-only').checked};
    const result = await request('profiles', {...filter, ...(after ? {after} : {})});
    next = result.next;
    if (!after) profiles = new Map();
    $('profiles').replaceChildren(...result.profiles.map(profile => {
      profiles.set(profile.id, profile.displayName);
      const option = document.createElement('option');
      option.value = profile.id;
      option.disabled = !profile.available;
      option.textContent = profile.displayName + ' · #' + profile.id + (profile.available ? '' : ' (adopted)');
      return option;
    }));
    if (!result.profiles.length) $('profiles').add(new Option('No matching profiles', ''));
    $('adopt').disabled = !result.profiles.some(profile => profile.available);
    $('profile-more').hidden = !next;
  }

  async function loadHistory() {
    const result = await request('history', {leaseId: adoption.leaseId});
    $('action-count').textContent = 'Actions (' + result.actions.length + ')';
    $('actions').replaceChildren(...result.actions.map(action => {
      const item = document.createElement('li');
      item.textContent = [action.date.slice(0, 10), action.title, action.text].filter(Boolean).join(' · ');
      return item;
    }));
    topics = new Map(result.discussions.map(topic => [topic.id, topic]));
    $('topics').replaceChildren(...result.discussions.map(topic => new Option(topic.title, topic.id)));
    $('topics').hidden = !topics.size;
    $('history-status').textContent = topics.size ? 'Discussions (' + topics.size + ')'
      : 'This profile has no discussions through ad-hoc public membership.';
    if (topics.size) await openDiscussion();
  }

  async function openDiscussion(append = false) {
    const topic = topics.get($('topics').value);
    if (!adoption || !topic) return;
    const fields = {topicId: topic.id, leaseId: adoption.leaseId};
    if (append && more) fields.after = more;
    if (!append) $('messages').replaceChildren();
    $('send-form').hidden = true;
    $('message-more').hidden = true;
    $('topic-title').textContent = topic.title + (topic.preview ? '' : ' · Read only');
    $('refresh').hidden = false;
    const result = await request(topic.preview ? 'discussion' : 'archive', fields);
    more = result.next;
    $('messages').append(...result.messages.map(message => {
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = String(message.timestamp ?? '').slice(0, 16).replace('T', ' ');
      item.append(time, (String(message.uid) === adoption.profileId ? adoption.displayName
        : profiles.get(String(message.uid)) ?? 'Profile ' + message.uid) + ': ' + message.text);
      return item;
    }));
    if (!result.messages.length && !append) $('messages').textContent = 'No messages yet.';
    $('message-more').hidden = !more;
    $('send-form').hidden = !topic.preview;
  }

  async function act(work) {
    if (busy) return;
    busy = true;
    $('topics').disabled = true;
    try {
      await work();
      status(adoption ? 'Profile adopted.' : auth.currentUser ? 'Choose a synthetic profile.' : 'Sign in to adopt a profile.');
    } catch (error) {
      if (error.code === 'functions/failed-precondition' && adoption) {
        adoption = null;
        pending = null;
        showAdoption();
      }
      status(error.message ?? 'Sandbox request failed.');
    } finally {
      busy = false;
      $('topics').disabled = false;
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
  $('search-form').onsubmit = event => {
    event.preventDefault();
    act(() => list());
  };
  $('members-only').onchange = () => act(() => list());
  $('topics').onchange = () => act(async () => {
    pending = null;
    $('message-text').value = '';
    await openDiscussion();
  });
  $('message-more').onclick = () => act(() => openDiscussion(true));
  $('profile-more').onclick = () => act(() => list(next));
  $('release').onclick = () => act(async () => {await release(); await list();});
  $('refresh').onclick = () => act(openDiscussion);
  $('adopt-form').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      adoption = await request('adopt', {profileId: $('profiles').value});
      showAdoption();
      await loadHistory();
    });
  };
  $('send-form').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      if (!adoption) return;
      const topicId = $('topics').value;
      if (!topics.get(topicId)?.preview) return;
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
    epoch++;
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
      if (adoption) await loadHistory();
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
