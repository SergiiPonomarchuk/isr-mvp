"use strict";
// Exact repository inputs only. No arbitrary paths/refs, credentials, SDK or API.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process'),A=require('../../contribution-assessment');
const ROOT=path.resolve(__dirname,'../../..'),FIX='specs/tasks/Contribution-assessment-fixtures/',CAPTURE='specs/tasks/Contribution-capture-evidence/final-739675b/capture-7-human-readback.json';
function file(name,max=262144){const raw=fs.readFileSync(path.join(ROOT,FIX+name));if(raw.length>max)throw Error('assessment_limit');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}
async function load(){const pins=file('bindings.json'),cards=file('cards.json'),rubric=file('rubric.json'),raw=execFileSync('git',['show','HEAD:'+CAPTURE],{cwd:ROOT,maxBuffer:1048577,windowsHide:true});if(pins.capture_path!==CAPTURE)throw Error('capture_path');const capturePin={sha256:pins.capture_git_sha256,epoch_id:pins.capture_epoch_id},snapshot=await A.capture(raw,capturePin),intakePins={rubric_hash:pins.rubric_hash,card_hashes:pins.card_hashes},intake=A.intake(snapshot,cards,rubric,intakePins);return {snapshot,intake,raw,cards,rubric,pins:intakePins,capture_pin:capturePin};}
function target(){const f=require('../contribution-voting/fixture').fixture();return {version:'contribution-voting-1',public_id:'assessed_capture_control',members:f.profiles,activation:f.activation,weights:f.weights};}
function request(data){return {capture_raw:data.raw.toString('utf8'),capture_pin:data.capture_pin,cards:data.cards,rubric:data.rubric,pins:data.pins,intake:data.intake};}
module.exports={ROOT,FIX,CAPTURE,load,target,request};
