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
  let parentID = null;
  let older = null;
  let writable = false;
  let auditFilter = null;
  let auditNext = null;

  function replyTo(message) {
    parentID = message?.id ?? null;
    $('reply').hidden = !message;
    $('reply-to').textContent = message ? 'Replying to #' + message.uid + ' · ' + message.text.slice(0, 100) : '';
    if (message) $('message-text').focus();
  }

  function clearThread() {
    replyTo(null);
    older = null;
    writable = false;
    $('deadline').textContent = '';
    $('close-topic').hidden = true;
    $('thread').hidden = true;
    $('posts').replaceChildren();
    $('older').hidden = true;
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function button(label, click) {
    const node = element('button', label);
    node.type = 'button';
    node.onclick = click;
    return node;
  }

  function renderPost(message) {
    const item = document.createElement('li');
    item.append(element('strong', 'Profile #' + message.uid),
      element('time', new Date(message.timestamp).toLocaleString()));
    if (message.quote) item.append(element('blockquote', message.quote));
    item.append(element('p', message.removed ? 'Removed by a moderator' : message.text));
    if (message.removed) return item;
    const controls = document.createElement('div');
    controls.className = 'sandbox-actions';
    if (writable) controls.append(button('Reply', () => replyTo(message)));
    const count = message.reactions.filter(r => r.selected).length;
    for (const reaction of message.reactions) {
      const label = reaction.type[0].toUpperCase() + reaction.type.slice(1) + ' ' + reaction.count;
      const control = button(label, () => act(async () => {
        await request('react', {leaseId: adoption.leaseId, topicId: $('topics').value,
          operationId: crypto.randomUUID(), messageId: message.id, type: reaction.type, add: !reaction.selected});
        if (message.id.startsWith('seed-')) {
          await openDiscussion();
          while (more && !$('messages').querySelector('[data-message="' + message.id + '"]')) await openDiscussion(true);
        } else await loadPosts();
      }));
      control.setAttribute('aria-pressed', String(reaction.selected));
      control.disabled = !writable || (reaction.selected ? !reaction.canUndo : count >= 2);
      controls.append(control);
    }
    item.dataset.message = message.id;
    item.append(controls);
    return item;
  }

  async function loadPosts(previous = false) {
    const result = await request('thread', {leaseId: adoption.leaseId, topicId: $('topics').value,
      ...(previous && older ? {after: older} : {})});
    older = result.next;
    $('older').hidden = !older;
    if (!previous) $('posts').replaceChildren();
    $('posts').prepend(...result.messages.reverse().map(renderPost));
    if (!result.messages.length && !previous) $('posts').textContent = 'No sandbox posts yet.';
    $('thread').hidden = false;
    $('send-form').hidden = !writable;
  }

  async function review(next = false) {
    if (!next) {
      $('records').replaceChildren();
      auditFilter = {filter: $('filter').value, value: $('filter-value').value.trim()};
    }
    const result = await request('audit', {...auditFilter, ...(next ? {after: auditNext} : {})});
    auditNext = result.next;
    $('audit-more').hidden = !auditNext;
    for (const row of result.records) {
      const item = document.createElement('li');
      item.append(element('strong', row.displayName + ' · ' + row.accountUid),
        element('p', ['Profile #' + row.profileId, 'Topic ' + row.topicId, row.timestamp,
          row.kind, row.type, row.content].filter(Boolean).join(' · ')));
      if (row.removedAt) item.append(element('span', 'Removed ' + row.removedAt));
      else if (!['thread.withdraw', 'thread.close'].includes(row.kind)) item.append(button('Remove', () => act(async () => {
        if (!window.confirm('Remove this visitor contribution?')) return;
        await request('remove', {id: row.id});
        item.replaceChildren(element('span', 'Removed'));
        if (adoption && $('topics').value === row.topicId) await openDiscussion();
      })));
      $('records').append(item);
    }
    if (!result.records.length && !next) $('records').textContent = 'No matching activity.';
  }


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
    clearThread();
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
    result.discussions.sort((a, b) => Number(Boolean(b.manual)) - Number(Boolean(a.manual)));
    $('topics').replaceChildren(...result.discussions.map(topic =>
      new Option((topic.manual ? 'Chat · ' : '') + topic.title, topic.id)));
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
    if (!append) {
      $('messages').replaceChildren();
      clearThread();
    }
    $('send-form').hidden = true;
    $('message-more').hidden = true;
    $('topic-title').textContent = topic.title;
    $('refresh').hidden = false;
    const result = await request(topic.preview ? 'discussion' : 'archive', fields);
    more = result.next;
    writable = Boolean(result.active);
    $('close-topic').hidden = !writable || $('moderation').hidden;
    $('deadline').textContent = topic.preview ? '' : (writable
      ? 'Open until a moderator closes this discussion.'
      : result.closed ? 'Closed by a moderator · Read only' : 'Read only')
      + (result.deadline ? ' Original deadline ' + result.deadline : '');
    $('messages').append(...result.messages.map(message => {
      if (result.active || result.closed) return renderPost(message);
      const item = document.createElement('li');
      const time = document.createElement('time');
      time.textContent = String(message.timestamp ?? '').slice(0, 16).replace('T', ' ');
      item.append(time, (String(message.uid) === adoption.profileId ? adoption.displayName
        : profiles.get(String(message.uid)) ?? 'Profile ' + message.uid) + ': ' + message.text);
      return item;
    }));
    if (!result.messages.length && !append) $('messages').textContent = 'No messages yet.';
    $('message-more').hidden = !more;
    $('send-form').hidden = !topic.preview && !result.active;
    if ((result.active || result.closed) && !append) await loadPosts();
  }

  async function act(work) {
    if (busy) return;
    busy = true;
    $('topics').disabled = true;
    $('posts').inert = true;
    $('messages').inert = true;
    try {
      await work();
      status(adoption ? 'Profile adopted.' : auth.currentUser ? 'Choose a synthetic profile.' : 'Sign in to adopt a profile.');
    } catch (error) {
      if (error.code === 'functions/failed-precondition' && adoption
        && (error.message.includes('adoption') || error.message.includes('Adopt a profile'))) {
        adoption = null;
        pending = null;
        showAdoption();
      }
      status(error.message ?? 'Sandbox request failed.');
    } finally {
      busy = false;
      $('topics').disabled = false;
      $('posts').inert = false;
      $('messages').inert = false;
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
  $('close-topic').onclick = () => act(async () => {
    if (!window.confirm('Close this discussion for everyone? All messages will remain readable.')) return;
    await request('closeThread', {leaseId: adoption.leaseId, topicId: $('topics').value,
      operationId: crypto.randomUUID()});
    $('message-text').value = '';
    pending = null;
    await openDiscussion();
  });
  $('cancel-reply').onclick = () => replyTo(null);
  $('older').onclick = () => act(() => loadPosts(true));
  $('audit-form').onsubmit = event => {
    event.preventDefault();
    act(() => review());
  };
  $('audit-more').onclick = () => act(() => review(true));
  $('send-form').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      if (!adoption) return;
      const topicId = $('topics').value;
      const preview = topics.get(topicId)?.preview;
      if (!preview && (!writable || $('thread').hidden)) return;
      const text = $('message-text').value.trim();
      if (!text) return;
      if (pending?.text !== text || pending?.leaseId !== adoption.leaseId || (pending?.parentID ?? null) !== parentID || pending?.topicId !== topicId) {
        pending = {text, operationId: crypto.randomUUID(), leaseId: adoption.leaseId, topicId, ...(parentID ? {parentID} : {})};
      }
      await request(preview ? 'send' : 'post', pending);
      replyTo(null);
      pending = null;
      $('message-text').value = '';
      if (preview) await openDiscussion();
      else await loadPosts();
    });
  };

  auth.onAuthStateChanged(async user => {
    const session = ++epoch;
    $('moderation').hidden = true;
    $('records').replaceChildren();
    $('filter-value').value = '';
    $('audit-more').hidden = true;
    auditFilter = auditNext = null;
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
      const claims = await user.getIdTokenResult();
      if (session !== epoch) return;
      $('moderation').hidden = claims.claims.sandboxModerator !== true;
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
