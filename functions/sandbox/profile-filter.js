'use strict';
const {jobRows}=require('../profile-data');


const {FieldPath} = require('firebase-admin/firestore');
const {ageInYears} = require('../isr');
const {isDate, todayIn} = require('../lifecycle');
const {haversineDistance, toLatLon} = require('../geo');
const {mapLocation} = require('../../prototype/sandbox/sandbox-mode');

function filters(data, check) {
  const age = n => n === undefined || (Number.isInteger(n) && n >= 0 && n <= 200);
  const {gender, ageMin, ageMax, profession, geo} = data;
  check((gender === undefined || gender === 'Male' || gender === 'Female')
    && age(ageMin) && age(ageMax) && !(ageMin > ageMax)
    && (profession === undefined || (typeof profession === 'string' && profession.length <= 100)),
  'invalid-argument', 'Check the gender, age range and profession.');
  let center;
  if (geo !== undefined) {
    check(geo && typeof geo === 'object' && !Array.isArray(geo) && Object.keys(geo).length === 3
      && (center = mapLocation(geo.x, geo.y)) && typeof geo.radiusKm === 'number'
      && Number.isInteger(geo.radiusKm * 10) && geo.radiusKm >= 0.1 && geo.radiusKm <= 5,
    'invalid-argument', 'Choose a point on Bilim and a radius from 0.1 to 5 km.');
  }
  const job = profession?.trim().toLowerCase();
  if (!gender && ageMin === undefined && ageMax === undefined && !job && !center) return null;
  return row => {
    if (gender && row.gender !== gender) return false;
    if ((ageMin !== undefined || ageMax !== undefined) &&
      (row.age === null || row.age < (ageMin ?? 0) || row.age > (ageMax ?? 200))) return false;
    if (job && !row.jobs.some(s => s.includes(job))) return false;
    return !center || Boolean(row.home && haversineDistance(row.home, center) <= geo.radiusKm * 1000);
  };
}

function attributes(profile, today) {
  const dob = typeof profile.birthDate === 'string' ? profile.birthDate.slice(0, 10) : '';
  const jobs = jobRows(profile.post);
  const anchors = Array.isArray(profile.geography) ? profile.geography : [];
  const home = anchors.find(a => a?.type === 'home')?.geo;
  return {
    displayName: typeof profile.displayName === 'string' ? profile.displayName : '',
    professions: jobs.map(post => post?.job).filter(job => typeof job === 'string' && job.trim()),
    name: typeof profile.displayName === 'string' ? profile.displayName.toLowerCase() : '',
    age: isDate(dob) && dob <= today ? ageInYears(dob, today) : null,
    gender: profile.gender,
    jobs: jobs.flatMap(post => typeof post?.job === 'string' ? [post.job.toLowerCase()] : []),
    home: toLatLon(home)
  };
}

// The indexed fields are immutable in this sandbox. Coalesce concurrent filter
// changes without putting the roster or its home coordinates in browser storage.
const indices = new WeakMap();
async function profileIndex(db, users, clock) {
  const day = todayIn(undefined, new Date(clock()));
  const entry = indices.get(db);
  if (entry?.day === day) return entry.ready;
  const ready = (async () => {
    const rows = new Map();
    const query = users.where('sandboxEligible', '==', true)
      .select('displayName', 'gender', 'birthDate', 'post', 'geography').orderBy(FieldPath.documentId()).limit(500);
    let cursor;
    do {
      const batch = await (cursor ? query.startAfter(cursor) : query).get();
      for (const doc of batch.docs) rows.set(doc.id, attributes(doc.data(), day));
      cursor = batch.size === 500 ? batch.docs.at(-1) : null;
    } while (cursor);
    return rows;
  })();
  indices.set(db, {day, ready});
  try {return await ready;}
  catch (error) {
    if (indices.get(db)?.ready === ready) indices.delete(db);
    throw error;
  }
}

module.exports = {filters, attributes, profileIndex};
