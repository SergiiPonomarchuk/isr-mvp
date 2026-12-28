'use strict';

(function () {
  const $ = id => document.getElementById(id);
  const mode = window.ISRSandboxMode;
  const status = message => {$('sandbox-status').textContent = message;};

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

  $('bilim-map').addEventListener('load', () => {$('bilim-map').hidden = false; $('use-geo').disabled = false;});
  $('bilim-map').addEventListener('error', () => {$('bilim-illustration').hidden = true;});

  let topics = new Map();
  let more = null;
  let filter = {};
  let epoch = 0;
  let adoption = null;
  const count = $('profile-count');
  const desktop = window.matchMedia('(min-width: 48.001rem)');
  if (count) {
    const resize = () => { $('profiles').size = desktop.matches ? 6 : 1; };
    desktop.addEventListener('change', resize);
    resize();
    $('bilim-map').onclick = event => {
      if (!desktop.matches || $('use-geo').disabled) return;
      $('use-geo').checked = true;
      chooseCenter(event);
    };
  }
  let next = null;
  let profiles = new Map();
  let busy = false;
  let pending = null;
  let parentID = null;
  let draftTopic = null;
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

  function clearThread(topicId = null) {
    if (!topicId || draftTopic !== topicId) {
      pending = null;
      $('message-text').value = '';
      replyTo(null);
    } else if (parentID) {
      // Keep the target even when paging hides the parent. Never resend as a new post.
      $('reply-to').textContent = 'Replying to the selected message';
    }
    draftTopic = topicId;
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
    if (message.id === parentID) {
      $('reply-to').textContent = message.removed ? 'Message removed. Cancel reply to start a new post.'
        : 'Replying to #' + message.uid + ' · ' + message.text.slice(0, 100);
    }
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
    if (!writable) replyTo(null);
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
          row.kind, row.type, row.content, row.changes?.step, row.changes?.status].filter(Boolean).join(' · ')));
      if (row.removedAt) item.append(element('span', 'Removed ' + row.removedAt));
      else if (!row.kind.startsWith('task.') && !row.kind.startsWith('round.') && !['thread.withdraw', 'thread.close'].includes(row.kind)) item.append(button('Remove', () => act(async () => {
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

  let round = null;
  let creation = null;
  const percent = value => (100 * value).toFixed(2) + '%';
  const roundTitle = {chat: 'Discussion', voting: 'Voting', approved: 'ToDo', inactive: 'Closed without a winner'};

  let newTask = null;

  function fillMembers(select, members, selected) {
    select.replaceChildren(...members.map(m => new Option(m.name + ' · #' + m.id, m.id)));
    select.value = selected;
  }

  async function editTask(task, command, fields = {}) {
    await request(command, {topicId: $('topics').value, leaseId: adoption.leaseId,
      operationId: crypto.randomUUID(), taskId: task.id, revision: task.revision, ...fields});
    await loadTasks();
  }

  function taskCard(task, members) {
    const card = document.createElement('article');
    const done = task.status === 'done';
    const owner = members.find(m => m.id === task.in_charge_uid);
    const assignee = (owner?.name || 'Profile') + ' · #' + task.in_charge_uid;
    const status = done ? 'Completed ' + task.completedAt.slice(0, 10)
      : task.progress ? 'In progress' : 'Pending';
    card.append(element('h4', task.step), element('p', assignee + (task.deadline ? ' · Due ' + task.deadline : '')),
      element('strong', status + ' · ' + task.progress + '%'));
    const meter = document.createElement('progress');
    meter.setAttribute('aria-label', 'Task progress');
    meter.max = 100;
    meter.value = task.progress;
    card.append(meter);
    const mine = task.in_charge_uid === adoption.profileId;
    if (done || !mine) {
      if (task.results) card.append(element('p', task.results));
      if (mine) card.append(button('Reopen task', () => act(() => editTask(task, 'reopenTask'))));
      return card;
    }
    const form = document.createElement('form');
    const pct = document.createElement('input');
    Object.assign(pct, {type: 'number', min: '0', max: '99', required: true, value: String(task.progress)});
    const note = document.createElement('textarea');
    Object.assign(note, {value: task.results, maxLength: 2000, rows: 2});
    const progressLabel = element('label', 'Progress (%) ');
    progressLabel.append(pct);
    const resultLabel = element('label', 'Progress notes or result');
    resultLabel.append(note);
    const actions = element('div', '');
    actions.className = 'sandbox-actions';
    actions.append(element('button', 'Save progress'), button('Mark complete', () =>
      act(() => editTask(task, 'completeTask', {results: note.value}))));
    form.append(progressLabel, resultLabel, actions);
    form.onsubmit = event => {
      event.preventDefault();
      act(() => editTask(task, 'progressTask', {progress: pct.valueAsNumber, results: note.value}));
    };
    card.append(form);
    const others = members.filter(member => member.id !== adoption.profileId);
    if (others.length) {
      const transfer = document.createElement('details');
      const target = document.createElement('select');
      target.setAttribute('aria-label', 'New assignee');
      fillMembers(target, others, others[0].id);
      transfer.append(element('summary', 'Reassign task'), target, button('Transfer', () => {
        if (window.confirm('Transfer responsibility to ' + target.selectedOptions[0].textContent + '?')) {
          act(() => editTask(task, 'assignTask', {assignee: target.value}));
        }
      }));
      card.append(transfer);
    }
    return card;
  }

  async function loadTasks() {
    const {tasks, members} = await request('todo', {topicId: $('topics').value, leaseId: adoption.leaseId});
    const completed = tasks.filter(t => t.status === 'done').length;
    $('todo-summary').textContent = tasks.length ? completed + ' of ' + tasks.length + ' tasks complete'
      : 'Add the first task for the winning option.';
    $('todo-progress').max = tasks.length || 1;
    $('todo-progress').value = completed;
    $('todo-progress').hidden = !tasks.length;
    $('tasks').replaceChildren(...tasks.map(task => taskCard(task, members)));
    fillMembers($('task-assignee'), members, $('task-assignee').value || adoption.profileId);
    $('todo').hidden = false;
  }

  $('task-create').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      const fields = {topicId: $('topics').value, leaseId: adoption.leaseId, step: $('task-step').value.trim(),
        assignee: $('task-assignee').value, deadline: $('task-deadline').value || null};
      const key = JSON.stringify(fields);
      if (newTask?.key !== key) newTask = {key, operationId: crypto.randomUUID()};
      await request('addTask', {...fields, operationId: newTask.operationId});
      newTask = null;
      $('task-create').reset();
      $('task-assignee').value = adoption.profileId;
      $('new-task').open = false;
      await loadTasks();
    });
  };

  function resetRound() {
    newTask = null;
    $('todo').hidden = true;
    $('new-task').open = false;
    $('task-create').reset();
    $('tasks').replaceChildren();
    $('task-assignee').replaceChildren();
    $('todo-summary').textContent = '';
    round = creation = null;
    $('round').hidden = true;
    $('follow-up').hidden = true;
    $('follow-up').open = false;
    $('create-follow').reset();
    $('propose').reset();
    $('choices').replaceChildren();
    for (const id of ['round-state', 'round-detail', 'round-weight', 'round-result', 'support-status']) {
      $(id).textContent = '';
    }
  }

  function displayRound(state) {
    round = state;
    const selected = $('topics').selectedOptions[0];
    if (selected) selected.textContent = roundTitle[state.phase] + ' · ' + state.title;
    const voting = state.phase === 'voting';
    const chat = state.phase === 'chat';
    $('round').hidden = false;
    $('round-state').textContent = roundTitle[state.phase] + (state.ends ? ' · Ends ' + state.ends : '');
    $('round-detail').textContent = state.followUp
      ? state.followUp.location + ' · Created by profile #' + state.followUp.author + '\n' + state.followUp.description
      : 'Fresh sandbox round · Original votes and results are preserved separately.';
    $('round-weight').textContent = state.members + ' members · Your ISR ' + state.weight.toFixed(3)
      + ' of ' + state.pool.toFixed(3) + ' (' + percent(state.weight / state.pool) + ')';
    $('round-result').textContent = chat ? 'Proposed options (' + state.options.length + ')'
      : (state.result ? 'Winner · ' + state.options[state.result.winner] + ' · ' : '')
        + state.counted + ' ballots · ' + percent(state.turnout) + ' weighted turnout';
    $('choices').replaceChildren(...state.options.map((label, index) => {
      const item = document.createElement('label');
      if (voting) {
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'choice';
        input.value = index;
        input.required = true;
        input.checked = state.selected === index;
        item.append(input);
      }
      item.append(element('span', label + (chat ? '' : ' · ' + state.scores[index].toFixed(3) + ' ISR')));
      return item;
    }));
    $('cast').hidden = !voting;
    $('cast').textContent = state.selected === null ? 'Cast vote' : 'Update vote';
    $('propose').hidden = !chat || state.options.length >= 20;
    $('support').hidden = !chat && !voting;
    $('support').disabled = Boolean(state.blocked && !state.supporting);
    $('support').textContent = state.supporting ? 'Withdraw support' : chat ? 'Support starting voting' : 'Support finishing voting';
    $('support-status').textContent = chat || voting ? percent(state.support)
      + ' of 30% ISR support required to ' + (chat ? 'start' : 'finish') + ' voting.'
      + (state.blocked ? ' Currently blocked · ' + state.blocked : '') : '';
  }

  async function decide(command, fields) {
    const body = {leaseId: adoption.leaseId, topicId: $('topics').value, operationId: crypto.randomUUID(),
      revision: round.revision, ...fields};
    const result = await request(command, body);
    if (result.confirm) {
      const action = result.confirm === 'start_voting' ? 'start voting' : 'finish voting and freeze the result';
      if (!window.confirm('Support will reach ' + percent(result.share) + '. Proceed to ' + action + '?')) return;
      await request(command, {...body, confirm: true});
    }
    await loadHistory(body.topicId);
  }

  $('create-follow').onsubmit = event => {
    event.preventDefault();
    act(async () => {
      const topic = topics.get($('topics').value);
      const body = {leaseId: adoption.leaseId, topicId: topic.sourceId || topic.id,
        title: $('follow-title').value.trim(), description: $('follow-detail').value.trim(),
        location: $('follow-place').value, options: $('follow-options').value.split('\n').map(s => s.trim()).filter(Boolean)};
      const key = JSON.stringify(body);
      if (creation?.key !== key) creation = {key, operationId: crypto.randomUUID()};
      const result = await request('createFollowUp', {...body, operationId: creation.operationId});
      pending = null;
      $('message-text').value = '';
      await loadHistory(result.topicId);
    });
  };
  $('propose').onsubmit = event => {
    event.preventDefault();
    act(() => decide('propose', {label: $('new-option').value.trim()}));
  };
  $('ballot').onsubmit = event => {
    event.preventDefault();
    const input = $('choices').querySelector(':checked');
    if (input) act(() => decide('ballot', {choice: Number(input.value)}));
  };
  $('support').onclick = () => act(() => decide('support', {confirm: false}));

  function showAdoption() {
    resetRound();
    $('profile-picker').hidden = Boolean(adoption);
    $('profile-title').textContent = adoption ? 'Your profile' : 'Adopt a profile';
    if (auth.currentUser && !adoption && !$('bilim-map').hasAttribute('src')) $('bilim-map').src = mode.image;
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

  let point = {x: 0.5, y: 0.5};
  let filterVersion = 0;
  let filterTimer;
  const clamp = n => Math.min(1, Math.max(0, n));

  function drawGeo() {
    const enabled = $('use-geo').checked;
    const radius = $('radius').valueAsNumber;
    $('radius').disabled = !enabled;
    $('radius-value').value = radius.toFixed(1) + ' km';
    $('geo-target').hidden = $('geo-center').hidden = !enabled;
    const style = $('geo-target').style;
    // Keep the pin visible even when its tip is at the upper edge.
    $('geo-pin').style.transform = point.y < 0.24
      ? 'translate(-50%, -4%) rotate(180deg)' : 'translate(-50%, -96%)';
    style.setProperty('--x', point.x * 100 + '%');
    style.setProperty('--y', point.y * 100 + '%');
    style.setProperty('--diameter', 200 * radius * mode.map.pixelsPerKm / mode.map.width + '%');
    $('geo-hint').textContent = enabled
      ? 'Choose a point on the map or use arrow keys. Only homes within the radius are included.'
      : 'Enable Use Geo to filter by home location.';
  }

  function resetFilters() {
    clearTimeout(filterTimer);
    filterVersion++;
    $('search-form').reset();
    $('age-max').setCustomValidity('');
    $('use-geo').checked = false;
    $('radius').value = '1';
    point = {x: 0.5, y: 0.5};
    drawGeo();
  }

  function scheduleSearch(delay = 0) {
    clearTimeout(filterTimer);
    const version = ++filterVersion;
    $('adopt').disabled = $('profiles').disabled = true;
    if (count) count.textContent = '(…)';
    else $('profile-more').hidden = true;
    const low = $('age-min').valueAsNumber, high = $('age-max').valueAsNumber;
    $('age-max').setCustomValidity(low > high ? 'Maximum age must be at least the minimum age.' : '');
    if (!$('search-form').checkValidity()) {
      $('profile-hint').textContent = low > high ? 'Check the age range.' : 'Enter whole ages from 0 to 200.';
      return;
    }
    $('profile-hint').textContent = 'Finding profiles…';
    const run = () => {
      if (version !== filterVersion || !auth.currentUser || adoption) return;
      if (busy) { filterTimer = setTimeout(run, 80); return; }
      act(() => list());
    };
    filterTimer = setTimeout(run, delay);
  }

  $('use-geo').onchange = () => { drawGeo(); scheduleSearch(); };
  $('radius').oninput = () => { drawGeo(); scheduleSearch(180); };
  $('geo-center').onclick = () => { point = {x: 0.5, y: 0.5}; drawGeo(); scheduleSearch(); };
  $('geo-target').onclick = chooseCenter;
  function chooseCenter(event) {
    if (!event.detail) return;
    const box = $('bilim-map').getBoundingClientRect();
    point = {x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height)};
    drawGeo();
    scheduleSearch();
  };
  $('geo-target').onkeydown = event => {
    const step = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[event.key];
    if (!step) return;
    event.preventDefault();
    const pixels = mode.map.pixelsPerKm * (event.shiftKey ? .5 : .05);
    point = {x: clamp(point.x + step[0] * pixels / mode.map.width),
      y: clamp(point.y + step[1] * pixels / mode.map.height)};
    drawGeo();
    scheduleSearch(150);
  };

  async function list(after) {
    const version = filterVersion;
    if (!after) {
      filter = {search: $('search').value.trim(), membersOnly: $('members-only').checked,
        votingOnly: $('voting-only').checked, todoOnly: $('todo-only').checked};
      if ($('issue-title')?.value.trim()) filter.issueTitle = $('issue-title').value.trim();
      if ($('gender').value) filter.gender = $('gender').value;
      if ($('profession').value.trim()) filter.profession = $('profession').value.trim();
      if ($('age-min').value) filter.ageMin = $('age-min').valueAsNumber;
      if ($('age-max').value) filter.ageMax = $('age-max').valueAsNumber;
      if ($('use-geo').checked) filter.geo = {...point, radiusKm: $('radius').valueAsNumber};
    }
    $('profiles').disabled = $('adopt').disabled = true;
    if (count) count.textContent = '(…)';
    else $('profile-more').hidden = true;
    const result = await request('profiles', {...filter, ...(after ? {after} : {})});
    if (version !== filterVersion || adoption) return;
    $('profiles').disabled = false;
    next = result.next;
    if (!after) profiles = new Map();
    $('profiles').replaceChildren(...result.profiles.map(profile => {
      profiles.set(profile.id, profile.displayName);
      const option = document.createElement('option');
      option.value = profile.id;
      option.disabled = !profile.available;
      const label = count ? [profile.displayName, '#' + profile.id,
        profile.age == null ? 'Age unknown' : profile.age + ' y.o.',
        profile.profession || 'Profession unknown'].join(' - ') : profile.displayName + ' · #' + profile.id;
      option.textContent = label + (profile.available ? '' : ' (adopted)');
      return option;
    }));
    if (!result.profiles.length) $('profiles').add(new Option('No matching profiles', ''));
    $('profile-hint').textContent = result.issueMatch === false
      ? 'Enter the exact title of a single open sandbox discussion or vote.'
      : result.issueMatch === true ? (result.profiles.length
        ? 'These profiles are already members of this issue’s public.'
        : 'No profiles in this public match the other filters.')
      : result.profiles.length ? '' : filter.todoOnly
      ? 'ToDo becomes available when a sandbox vote has a winner. Try clearing a filter.'
      : 'Try a different name, ID or filter.';
    $('adopt').disabled = !result.profiles.some(profile => profile.available);
    if ($('profiles').selectedIndex < 0 || $('profiles').selectedOptions[0]?.disabled) {
      $('profiles').selectedIndex = result.profiles.findIndex(profile => profile.available);
    }
    if (count) count.textContent = '(' + result.profiles.filter(p => p.available).length.toLocaleString('en-US') + ')';
    else $('profile-more').hidden = !next;
  }

  async function loadHistory(selected) {
    const result = await request('history', {leaseId: adoption.leaseId});
    $('action-count').textContent = 'Actions (' + result.actions.length + ')';
    $('actions').replaceChildren(...result.actions.map(action => {
      const item = document.createElement('li');
      item.textContent = [action.date.slice(0, 10), action.title, action.text].filter(Boolean).join(' · ');
      return item;
    }));
    topics = new Map(result.discussions.map(topic => [topic.id, topic]));
    const priority = topic => topic.phase === 'approved' && $('todo-only').checked ? 3
      : topic.phase === 'voting' && $('voting-only').checked ? 2 : Number(Boolean(topic.manual));
    result.discussions.sort((a, b) => priority(b) - priority(a));
    $('topics').replaceChildren(...result.discussions.map(topic =>
      new Option((topic.phase ? roundTitle[topic.phase] + ' · ' : topic.manual ? 'Chat · ' : '') + topic.title, topic.id)));
    $('topics').hidden = !topics.size;
    $('history-status').textContent = topics.size ? 'Discussions (' + topics.size + ')'
      : 'This profile has no discussions through ad-hoc public membership.';
    if (topics.has(selected)) $('topics').value = selected;
    if (topics.size) await openDiscussion();
  }

  async function openDiscussion(append = false) {
    const topic = topics.get($('topics').value);
    if (!adoption || !topic) return;
    const fields = {topicId: topic.id, leaseId: adoption.leaseId};
    if (append && more) fields.after = more;
    if (!append) {
      $('messages').replaceChildren();
      resetRound();
      clearThread(topic.id);
    }
    $('send-form').hidden = true;
    $('message-more').hidden = true;
    $('topic-title').textContent = topic.title;
    $('refresh').hidden = false;
    $('follow-up').hidden = Boolean(topic.preview);
    if (topic.phase && !append) {
      displayRound(await request('round', fields));
      if (round.phase === 'approved') await loadTasks();
    }
    if (topic.sourceId) {
      writable = round.phase === 'chat';
      await loadPosts();
      return;
    }
    const result = await request(topic.preview ? 'discussion' : 'archive', fields);
    more = result.next;
    writable = Boolean(result.active);
    $('close-topic').hidden = !writable || $('moderation').hidden;
    $('deadline').textContent = topic.preview ? '' : topic.phase ? 'Original discussion · Read only' : (writable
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
    $('todo').inert = $('round').inert = $('follow-up').inert = true;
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
      $('todo').inert = $('round').inert = $('follow-up').inert = false;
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
    scheduleSearch();
  };
  $('search-form').oninput = event => scheduleSearch(event.target.type === 'search' ? 300 : 120);
  $('clear-filters').onclick = () => { resetFilters(); scheduleSearch(); };
  $('topics').onchange = () => act(async () => {
    pending = null;
    $('message-text').value = '';
    await openDiscussion();
  });
  $('message-more').onclick = () => act(() => openDiscussion(true));
  if (!count) $('profile-more').onclick = () => act(() => list(next));
  $('release').onclick = () => act(async () => {await release(); await list();});
  $('refresh').onclick = () => act(() => loadHistory($('topics').value));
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
    resetFilters();
    $('profiles').replaceChildren();
    $('moderation').hidden = true;
    $('moderation').open = false;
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
