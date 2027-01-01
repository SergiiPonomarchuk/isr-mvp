"use strict";
const ISR = require("./isr");
const AI = require("./ai-config");
const Lifecycle = require("./lifecycle");
const { evaluateDemographics } = require("./demographics");
const { nearestAnchor, gScore } = require("./geo");
const { vector, currentVector } = require("./similar-issues");
const { aggregateValues } = require("./public-values");
const MR1Review=require("./context-review"), MR1Engine=require("./mr1-engine"), MR1Service=require("./mr1-service");
const {PROJECT,openForJoin}=require("./sandbox/join-cutoff");
const r3 = x => Math.round(Number(x) * 1000) / 1000;
function fail(message, status = 409) { throw Object.assign(new Error(message), { status }); }
function socialScore(relations, uid) {
  const relation = (relations || []).find(r => String(r.relative) === String(uid));
  if (!relation) return 0;
  if (relation.tie != null) return Number(relation.tie) || 0;
  const type = String(relation.type || "").toLowerCase();
  if (["spouse", "partner", "wife", "husband"].includes(type)) return 0.3;
  if (["parent", "father", "mother", "child", "son", "daughter", "sibling", "sister", "brother"].includes(type)) return 0.2;
  return ["grandparent", "grandfather", "grandmother", "grandchild", "grandson", "granddaughter", "close friend"].includes(type) ? 0.1 : 0;
}
function joiningMember(user, vectors, issue, issueVector, creator) {
  if (!vectors || vectors.embedding_model !== AI.EMBED_MODEL || vectors.embedding_dims !== AI.EMBED_DIMS || vectors.embedding_template !== AI.EMBED_TEMPLATE_VERSION || (vector(vectors.profile_vector).length !== AI.EMBED_DIMS || !vector(vectors.profile_vector).every(Number.isFinite))) {
    fail("This profile needs current embeddings before joining.");
  }
  const d = evaluateDemographics(user, issue.demographics || {});
  const near = nearestAnchor(user.geography, issue.location);
  const g = near ? gScore(near.distance, issue.mu_distance_meters, issue.sigma_decay_meters) : 0;
  const s = Math.max(0, ISR.cosine(vector(vectors.profile_vector), issueVector));
  const x = socialScore(creator && creator.socialRelations, user.uid);
  const relevance = ISR.relevance({ D: d.score, G: g, S: s, X: x }, {
    w_D: issue.w_demographic, w_G: issue.w_geographic, w_S: issue.w_semantic, w_X: issue.w_social
  }, true);
  const adjustment = (issue.expertise_domain_parameters || {}).CBC_adjustment_factor || 1;
  const edu = ISR.educationSum(user.skills, vectors.experience_vectors || {}, issueVector, adjustment);
  const exp = ISR.experienceSum(user.skills, vectors.experience_vectors || {}, issueVector);
  let eduPart = edu;
  try { eduPart = ISR.educationPart(edu, ISR.ageInYears(user.birthDate, issue.created_at)); } catch (_) { /* Existing createIssue rule for an absent birth date. */ }
  return { user_id: user.uid, displayName: user.displayName || `User ${user.uid}`, D_score: d.score,
    D_match: d.match || null, G_score: g, G_anchor_type: near ? near.type : null,
    S_score: s, X_score: x, relevance_score: r3(relevance), education_expertise: r3(eduPart),
    experience_expertise: r3(exp), expertise_score: r3(eduPart + exp), expertise_source: "issue_vector",
    contribution_score: 0, accepted_rejected: null, membership_source: "explicit_join" };
}
async function joinIssue(db, input, timestamp, sandbox) {
  const sandboxProject=db.projectId===PROJECT;
  if (sandboxProject !== !!sandbox) fail("Use the authorized sandbox Join path.", 403);
  const requestedUid = String(input.submitterId || "");
  const issueId = String(input.issueId || "");
  if ((!sandbox && !/^\d+$/.test(requestedUid)) || !issueId || issueId.includes("/")) fail("Select a valid profile and issue.", 400);
  const issueRef = db.collection("issues").doc(issueId);
  const discussionRef = db.collection("discussions").doc(issueId);
  return db.runTransaction(async tx => {
    const binding = sandbox ? await sandbox.authorize(tx) : null;
    const uid = sandbox ? binding?.profileId : requestedUid;
    if (typeof uid!=="string" || !/^\d+$/.test(uid)) fail("Adopt this profile first.",403);
    const issueSnap = await tx.get(issueRef), discSnap = await tx.get(discussionRef);
    if (!issueSnap.exists || !discSnap.exists) fail("The issue is unavailable.", 404);
    const issue = issueSnap.data(), disc = discSnap.data();
    require("./publication-dispatch").legacyOnly(issue);
    require("./publication-dispatch").legacyOnly(disc);
    const mcSnaps = await tx.get(db.collection("microcommunities").where("issue_id", "==", issueId));
    if (mcSnaps.size !== 1) fail("The issue's public could not be resolved.");
    const mc = mcSnaps.docs[0];
    const memberSnaps = await tx.get(db.collection("microcommunity_members").where("microcommunity_id", "==", mc.id));
    const existing = memberSnaps.docs.map(s => ({ ref: s.ref, data: s.data() }));
    if (existing.some(m => String(m.data.user_id) === uid)) return { success: true, issue_id: issueId, already_member: true };
    if (Lifecycle.phaseOf(disc, issue) !== "chat" || /^(closed|archived|completed|cancelled|canceled)$/.test(issue.status || "")) fail("Joining is available during discussion. Open the issue to view its current state.");
    if (Lifecycle.isDate(issue.ends) && Lifecycle.isExpired(issue.ends, Lifecycle.todayIn(Lifecycle.TIME_ZONE))) fail("The issue's discussion deadline has passed.");
    const roundRef=sandbox ? db.collection("sandboxRounds").doc(issueId) : null;
    const roundState=roundRef ? (await tx.get(roundRef)).data() : null;
    if (roundRef) {
      const round=roundState;
      if (!openForJoin(round,sandbox.clock())) fail("Joining closed when voting support began or the discussion ended.");
      if (!MR1Review.supported(issue.scoring_version) || round.sourceId!==issueId || !Number.isSafeInteger(round.revision) ||
        round.members?.length!==existing.length ||
        !existing.every(m=>round.members.includes(String(m.data.user_id)) && round.weights?.[String(m.data.user_id)]===m.data.isr_score)) {
        fail("The sandbox scoring round does not match its membership.");
      }
    }
    const userSnap = await tx.get(db.collection("users").doc(uid));
    const space=issue.mr1_model?.embedding_space;
    if (sandbox && !space) fail("Missing sandbox embedding space.");
    const offline=space ? require("./sandbox/mr1-offline") : null;
    if (offline && (!sandbox || space!==offline.SPACE)) fail("Unsupported sandbox embedding space.");
    if (offline) {
      for (const prior of existing) prior.data = offline.readMember(prior.data);
    }
    const vectorsSnap = offline ? null : await tx.get(db.collection("user_vectors").doc(uid));
    const issueVectorSnap = await tx.get(db.collection("issue_vectors").doc(issueId));
    const mr1 = MR1Review.supported(issue.scoring_version);
    if (issue.scoring_version && !mr1) fail("This issue uses an unsupported scoring version.");
    if (mr1 && MR1Review.hash(issue.mr1_model) !== issue.mr1_model_hash) fail("The issue scoring model changed.");
    const creator = mr1 ? null : await tx.get(db.collection("users").doc(String(issue.submitter_id || disc.creator_uid)));
    if (!userSnap.exists || !issueVectorSnap.exists) fail("The profile or issue vector is unavailable.");
    if (sandbox && userSnap.get("sandboxEligible")!==true) fail("Profile unavailable.",403);
    const embedding = issueVectorSnap.data();
    if (!(offline ? offline.current(embedding, issue) : currentVector(embedding, issue))) fail("This issue needs a current issue vector before joining.");
    const member = mr1 ? MR1Engine.joining(userSnap.data(), offline ? offline.vectors(userSnap.data()) : vectorsSnap.exists ? vectorsSnap.data() : null, issue, issue.mr1_model, existing)
      : joiningMember(userSnap.data(), vectorsSnap.exists ? vectorsSnap.data() : null, issue, vector(embedding.vector), creator.exists ? creator.data() : {});
    const ref = db.collection("microcommunity_members").doc(`${mc.id}_${uid}`);
    const members = [...existing, { ref, data: member }];
    const userRefs = members.map(m => db.collection("users").doc(String(m.data.user_id)));
    const users = await tx.getAll(...userRefs, { fieldMask: ["uid", "values_taxonomy"] });
    const breakdown = ISR.isrForPublic(members.map(m => ({ uid: String(m.data.user_id), R: m.data.relevance_score, E: m.data.expertise_score })), issue);
    const contributionService=offline ? require('./sandbox/contribution') : null;
    const contributionRef=contributionService ? db.collection(contributionService.snapshots).doc(issueId) : null;
    const prior=contributionRef ? (await tx.get(contributionRef)).data() : null;
    const contribution=prior ? await contributionService.apply(db,tx,issueId,
      members.map(m=>({uid:String(m.data.user_id),R:m.data.relevance_score,E:m.data.expertise_score})),
      {w_relevance:issue.w_relevance,w_expertise:issue.w_expertise,w_contribution:issue.w_contribution},prior.cutoff,prior,uid) : null;
    const relevance = {}, isr = {};
    const staged=[];
    members.forEach((m, i) => {
      const b = breakdown[i];
      const fields = { normalized_relevance: r3(b.R_norm), normalized_experience: r3(b.E_norm),
        normalized_contribution: r3(b.C_norm), contribution_source: b.contribution_source, isr_score: r3(b.isr), calculated_at: mr1 ? new Date() : timestamp };
      const assessed=contribution?.scores[String(m.data.user_id)];
      if(assessed){
        fields.isr_score=assessed.weight;
        fields.contribution_score=assessed.C;
      }
      relevance[String(m.data.user_id)] = r3(m.data.relevance_score);
      isr[String(m.data.user_id)] = fields.isr_score;
      if (m === members[members.length - 1]) {
        const row=offline ? {...offline.storedMember(member),isr_score:fields.isr_score,
          membership_source:member.membership_source,microcommunity_id:mc.id,
          ...(assessed?{contribution_score:assessed.C}:{})}
          : {...member,...fields,microcommunity_id:mc.id};
        staged.push([m.ref,row,true]);
      } else staged.push([m.ref,offline?{isr_score:fields.isr_score,...(assessed?{contribution_score:assessed.C}:{})}:fields,false]);
    });
    const taxonomies = users.filter(s => s.exists && s.data().values_taxonomy).map(s => ({ relevance: relevance[s.id], taxonomy: s.data().values_taxonomy }));
    const mcUpdate = { member_count: members.length, values_taxonomy: aggregateValues(taxonomies) };
    const eventRef = db.collection("membership_events").doc(`${issueId}_${uid}`);
    const event = { issue_id: issueId, microcommunity_id: mc.id, user_id: uid, type: "explicit_join", created_at: mr1 ? new Date() : timestamp };
    if (sandbox) {
      event.accountUid=sandbox.actor.uid;
      event.displayName=sandbox.actor.name;
      event.leaseId=binding.leaseId;
    }
    const receipt=sandbox?.joinReceipt?.(eventRef,uid);
    const roundPatch=roundRef ? {members:Object.keys(isr),weights:isr,revision:roundState.revision+1} : null;
    if (mr1) {
      const previous = new Map(existing.map(m => [m.ref.path, m.data]));
      MR1Service.capacity(db, [
        ...staged.map(([ref, fields, created]) => [ref, created || offline ? fields : {...previous.get(ref.path), ...fields}]),
        [issueRef, {...issue, relevance_scores: relevance, isr_scores: isr}],
        [discussionRef, {...disc, relevance_scores: relevance, isr_scores: isr, participants: Object.keys(isr)}],
        [mc.ref, {...mc.data(), ...mcUpdate}], [eventRef, event], ...(receipt ? [receipt] : []),
        ...(roundRef ? [[roundRef,{...roundState,...roundPatch}]] : []),
        ...(contribution ? [[contributionRef,contribution.snapshot]] : [])
      ],offline?.MAX_COMMIT_BYTES);
    }
    if (sandbox && binding.expiresAt<=sandbox.clock()) fail("Adoption ended.",403);
    if (roundRef) {
      if (!openForJoin(roundState,sandbox.clock())) fail("Joining closed before this change completed.");
      tx.update(roundRef,roundPatch);
    }
    if(contribution)tx.set(contributionRef,contribution.snapshot);
    for (const [ref, data, created] of staged) { if (created) tx.create(ref, data); else tx.update(ref, data); }
    tx.update(issueRef, { relevance_scores: relevance, isr_scores: isr });
    tx.update(discussionRef, { relevance_scores: relevance, isr_scores: isr, participants: Object.keys(isr) });
    tx.update(mc.ref, mcUpdate);
    tx.create(eventRef, event);
    if (receipt) tx.create(...receipt);
    return { success: true, issue_id: issueId, already_member: false, members_count: members.length };
  });
}
module.exports = { joiningMember, socialScore, joinIssue };
