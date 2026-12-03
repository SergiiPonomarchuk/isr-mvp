/* Local Contribution queue and correction rehearsal. */
(() => {
  "use strict";
  const params = new URLSearchParams(location.search);
  const flag = "correction_review_fixture";
  const API = "http://127.0.0.1:5862";
  const VERSION = "contribution-rehearsal-1";
  const REVIEWER = "independent_fixture_reviewer";
  const INSTANCE = "human_main";
  const ACTORS = ["10", "100", "101", "102", REVIEWER];
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const format = value => String(value ?? "Unknown");
  const label = actor => actor === REVIEWER ? "Independent reviewer" : "Synthetic member " + actor;
  const requested = params.has(flag);
  const adapter = { requested, renderers: null, start };
  window.ISRCorrectionReviewFixture = adapter;
  if (!requested) return;
  if (location.origin !== "http://127.0.0.1:5860" || [...params.keys()].length !== 2 ||
      params.get("emulator") !== "1" || params.get(flag) !== "1") throw new Error("Wrong rehearsal URL.");

  const operationKey = "correctionRehearsalOperation";
  const actorKey = "correctionRehearsalActor";
  let meta, current, busy = false, actor = "10";
  const notify = message => { $("correction-review-status").textContent = message; };

  async function rpc(path, request) {
    const response = await fetch(API + path, request ? {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", "X-ISR-Session": meta.grant },
      body: JSON.stringify(request)
    } : { cache: "no-store" });
    const value = await response.json();
    if (!response.ok) {
      const error = new Error(value.error || "Request refused.");
      error.received = true;
      throw error;
    }
    return value;
  }

  function modal(title, html) {
    $("section-modal-title").textContent = title;
    $("section-modal-body").innerHTML = html;
    $("section-modal-overlay").classList.add("active");
    $("modal-close-btn").focus();
  }

  function close() {
    $("section-modal-overlay").classList.remove("active");
    $("correction-review-open").focus();
  }

  function card(card, title) {
    if (!card) return "";
    return "<details><summary>" + esc(title) + "</summary><p>" + esc(card.intended_outcome) + "</p>" +
      card.evidence.map(row => "<p>" + esc(row.text) + "</p>").join("") +
      Object.entries(card.operands).map(([key, value]) => "<p>" + esc(key.replaceAll("_", " ")) + " " +
        esc(format(value.value)) + " " + esc(value.unit) + ". " + esc(value.reason) + "</p>").join("") +
      "<p>" + esc(card.all_null_reason) + "</p>" +
      card.domains.map((domain, n) => "<p>Domain " + (n + 1) + " В· " + esc(domain.state.replaceAll("_", " ")) +
        " В· " + esc(domain.score ?? "No score") + " В· " + esc(domain.reason) + "</p>" +
        (domain.items || []).filter(item => item).map(item => "<p>Item " + esc(item.score) +
          " В· " + esc(item.reason) + "</p>").join("")).join("") + "</details>";
  }

  function caseDetails(c) {
    const decision = c.hold ?? c.resolution ?? c.pending_decision;
    const status = c.hold ? "Hold active" : c.resolution ? "Resolved" :
      c.pending_decision ? "Awaiting verification" : c.status === "source_review" ? "Source identity review" : "Open dispute";
    return "<details open><summary>" + status + "</summary>" +
      c.evidence.map(row => "<p>" + esc(row.text) + " " + esc(row.basis) + "</p>").join("") +
      (decision ? "<p>" + esc(decision.reason) + "</p><p>" + esc(decision.needed_evidence) + "</p>" : "") +
      (c.pending_decision ? "<p>Pending " + esc(c.pending_decision.kind) + " В· fixture availability " +
        esc(c.pending_decision.published_at) + "</p>" : "") + "</details>";
  }

  function queuePanel() {
    const next = current.next;
    const waiting = sessionStorage.getItem(operationKey);
    modal("Contribution review and correction", "<p><strong>" + current.counts.assessed + " of " + current.counts.required +
      " actions assessed</strong> В· Fixture cutoff " + esc(current.cutoff) + "</p>" +
      current.actions.map(row => "<div class=\"dash-card\"><p><strong>" + esc(row.text) + "</strong></p>" +
        "<p>" + esc(label(row.actor_uid)) + " В· " + esc(row.status.replaceAll("_", " ")) + "</p>" +
        row.questions.map(question => "<p>" + esc(question.prompt) + "</p>").join("") +
        card(row.card, "Assessment evidence") +
        (row.candidate && row.approval ? card(row.candidate, "Replacement candidate") : "") + "</div>").join("") +
      "<h3>Reports</h3>" + current.reports.map(report => "<p>" + esc(report.text) + " В· " +
        esc(report.status.replaceAll("_", " ")) + ". " + esc(report.reason) + "</p>").join("") +
      current.cases.map(caseDetails).join("") +
      (current.holds.length ? "<p><strong>Check blocked for the held action.</strong> " +
        esc(current.holds[0].reason) + "</p>" : "") +
      (next ? "<p>Next action for " + esc(label(next.actor_uid)) + "</p><button id=\"correction-review-step\"" +
        ((actor === next.actor_uid && !waiting) ? "" : " disabled") + ">" + esc(next.label) + "</button>" : "<p>Walkthrough complete.</p>") +
      (waiting ? '<button id="correction-review-retry">Retry the same save</button>' : "") +
      '<button id="correction-review-refresh">Refresh</button><button id="correction-review-earlier">Earlier vote</button>' +
      Object.keys(current.previews).map(key =>
        '<button data-correction-preview="' + esc(key) + '">Check result В· ' + esc(key.replaceAll("_", " ")) + "</button>").join(""));
    $("correction-review-step")?.addEventListener("click", () => run(advance));
    $("correction-review-retry")?.addEventListener("click", () => run(retry));
    $("correction-review-refresh").onclick = () => run(refresh);
    $("correction-review-earlier").onclick = earlierPanel;
    document.querySelectorAll("[data-correction-preview]").forEach(button => {
      button.onclick = () => previewPanel(button.dataset.correctionPreview);
    });
  }

  function previewPanel(key) {
    const preview = current.previews[key];
    modal("Contribution Check result", "<p>Fixture cutoff " + esc(preview.cutoff) + "</p>" +
      preview.diagnostics.actions.map(row => "<p>Action " + esc(row.action_id) + " В· Force " +
        esc(row.force) + " В· Contribution " + esc(row.contribution) + "</p>").join("") +
      preview.board.members.map(row => "<p>" + esc(label(row.uid)) + " В· C " + esc(row.C) +
        " В· Normalized C " + esc(row.C_norm) + " В· Voting weight " + esc(row.voting_weight) + "</p>").join("") +
      '<button id="correction-review-back">Back</button>');
    $("correction-review-back").onclick = queuePanel;
  }

  function earlierPanel() {
    const earlier = current.earlier;
    const topic = { name: "Earlier notice decision", description: "Retained synthetic result",
      creatorName: "Synthetic member 10", participants: ACTORS.slice(0, 4), deadline: earlier.cutoff,
      geoposition: "Synthetic scenario", messages: [], relevance: "Retained", isrScore: "Retained",
      status: "approved", winning_option_index: earlier.outcome.winner,
      options: [{ label: "Post notices at both entrances", title: "Post notices at both entrances",
        author_name: "Synthetic fixture", budget: "Supplied", funding_source: "Supplied",
        resources_needed: [], description: [] }], tasks: [] };
    modal("Earlier vote", "<p>Winner В· " + esc(topic.options[0].title) + "</p><p>Original generation " +
      esc(earlier.generation_hash) + "</p>" + (adapter.renderers?.tasks(topic) ?? "") +
      '<button id="correction-review-back">Back</button>');
    document.querySelectorAll("#section-modal-body button:not(#correction-review-back)").forEach(button => { button.disabled = true; });
    $("correction-review-back").onclick = queuePanel;
  }

  async function refresh() {
    const wanted = actor;
    const view = await rpc("/view", { instance_id: INSTANCE, actor_uid: wanted });
    if (view.version !== VERSION || view.actor_uid !== wanted || view.instance_id !== INSTANCE) {
      throw new Error("Rehearsal view mismatch.");
    }
    if (actor !== wanted) return;
    current = view;
    queuePanel();
  }

  async function advance() {
    const next = current.next;
    if (!next || actor !== next.actor_uid || sessionStorage.getItem(operationKey)) return;
    if (/^(approve_|publish_|triage|identity_)/.test(next.id) && !confirm(next.label + "?")) return;
    const request = { instance_id: INSTANCE, actor_uid: actor, journal_head: current.journal_head,
      step_id: next.id, operation_id: "ui_" + crypto.randomUUID().replaceAll("-", "") };
    sessionStorage.setItem(operationKey, JSON.stringify({ session_id: meta.session_id, request }));
    await retry();
  }

  async function retry() {
    const pending = JSON.parse(sessionStorage.getItem(operationKey));
    if (!pending || pending.session_id !== meta.session_id || pending.request.actor_uid !== actor) {
      throw new Error("Stored save belongs to a different role or session.");
    }
    let receipt;
    try {
      receipt = await rpc("/step", pending.request);
    } catch (error) {
      if (error.received && ["step_or_role_refused", "stale_check_or_step", "operation_conflict"].includes(error.message)) {
        sessionStorage.removeItem(operationKey);
        await refresh();
      } else queuePanel();
      throw error;
    }
    if (receipt.operation_id !== pending.request.operation_id || receipt.actor_uid !== actor ||
        receipt.instance_id !== INSTANCE) throw new Error("Rehearsal receipt mismatch.");
    sessionStorage.removeItem(operationKey);
    await refresh();
  }

  async function run(action) {
    if (busy || !meta || Date.now() >= meta.expires_at) return;
    busy = true;
    try { await action(); notify("Ready"); }
    catch (error) { notify(error.message.replaceAll("_", " ")); }
    finally { busy = false; $("correction-review-role").value = actor; }
  }

  async function start() {
    const banner = document.createElement("div");
    banner.className = "publication-fixture-controls";
    banner.innerHTML = '<strong>Local Contribution rehearsal В· Synthetic data</strong><label>Role ' +
      '<select id="correction-review-role">' + ACTORS.map(uid => '<option value="' + esc(uid) + '">' +
      esc(label(uid)) + "</option>").join("") + '</select></label><button id="correction-review-open">Review queue</button>' +
      '<span id="correction-review-status" role="status">Connecting</span><span id="correction-review-expiry"></span>';
    document.querySelector(".navbar").insertAdjacentElement("afterend", banner);
    document.querySelector(".main_content").replaceChildren();
    $("menu-button").disabled = true;
    document.addEventListener("click", event => {
      if (!event.target.closest("[data-section], #logo, #menu-button")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      run(refresh);
    }, true);
    $("modal-close-btn").onclick = close;
    document.addEventListener("keydown", event => {
      if (!$("section-modal-overlay").classList.contains("active")) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close(); }
      if (event.key !== "Tab") return;
      const focus = [...$("section-modal-overlay").querySelectorAll("button,summary")].filter(
        element => !element.disabled && element.getClientRects().length);
      if ((event.shiftKey && document.activeElement === focus[0]) ||
          (!event.shiftKey && document.activeElement === focus.at(-1))) {
        event.preventDefault();
        (event.shiftKey ? focus.at(-1) : focus[0]).focus();
      }
    }, true);
    try {
      meta = await rpc("/meta");
      if (meta.version !== VERSION || meta.project !== "demo-contribution-correction-review" ||
          meta.firestore_host !== "127.0.0.1:8080" || Date.now() >= meta.expires_at) {
        throw new Error("Emulator identity could not be verified.");
      }
      const expiry = new Date(meta.expires_at);
      $("correction-review-expiry").textContent = "Expires " + expiry.toLocaleString("en-GB", { timeZone: "Europe/Kiev" }) + " Kyiv";
      const pending = JSON.parse(sessionStorage.getItem(operationKey));
      const saved = pending?.session_id === meta.session_id ? pending.request.actor_uid : sessionStorage.getItem(actorKey);
      if (pending && pending.session_id !== meta.session_id) sessionStorage.removeItem(operationKey);
      actor = ACTORS.includes(saved) ? saved : "10";
      $("correction-review-role").value = actor;
      $("correction-review-role").onchange = () => {
        if (busy || sessionStorage.getItem(operationKey)) { $("correction-review-role").value = actor; return; }
        actor = $("correction-review-role").value;
        sessionStorage.setItem(actorKey, actor);
        run(refresh);
      };
      $("correction-review-open").onclick = () => run(refresh);
      setTimeout(() => {
        $("correction-review-open").disabled = true;
        $("correction-review-role").disabled = true;
        close();
        notify("Rehearsal expired.");
      }, Math.max(0, meta.expires_at - Date.now()));
      await run(refresh);
    } catch (error) { notify(error.message); }
  }
})();