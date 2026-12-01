const express=require('express');
const fs=require('fs');
const path=require('path');
const ai=require('./ai');
const { translateBatch }=require('./translate');
const impact=require('./impact');
const knowledge=require('./support-knowledge');
const adminAuth=require('./admin-auth');
const challenges=require('./challenges');
const MASTER=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','master-activity-library.json'),'utf8'));
const REPORTS_PATH=path.join(__dirname,'..','data','support-reports.json');
const router=express.Router();

function readReports(){try{return JSON.parse(fs.readFileSync(REPORTS_PATH,'utf8'))}catch(e){return []}}
function writeReports(list){fs.writeFileSync(REPORTS_PATH,JSON.stringify(list,null,2))}

router.get('/health',(req,res)=>res.json({ok:true,service:'SPRING'}));

// --- Core AI pipeline (AI1-AI4): profile, environmental connections, personal
// activity library, and daily picks. All go through MAIN_AI (backend/aiConfig.js). ---
router.post('/ai/test',async(req,res)=>{try{const message=await ai.testConnection();res.json({ok:true,message})}catch(e){console.error('[AI TEST]',e);res.status(502).json({ok:false,error:'AI_CONNECTION_FAILED'})}});
router.post('/ai/bootstrap',async(req,res)=>{try{if(!req.body?.account) return res.status(400).json({ok:false,error:'ACCOUNT_REQUIRED'});const out=await ai.bootstrap(req.body.account,req.body.language||'en',req.body.previousLibrary||null);res.json({ok:true,...out})}catch(e){console.error('[AI BOOTSTRAP]',e);res.status(502).json({ok:false,error:'AI_BOOTSTRAP_FAILED'})}});
router.post('/ai/daily',async(req,res)=>{try{const {payload,library,habitLibrary,profile,research}=req.body||{};const out=await ai.daily({payload,library,habitLibrary,profile,research});res.json({ok:true,...out})}catch(e){console.error('[AI DAILY]',e);res.status(502).json({ok:false,error:'AI_DAILY_FAILED'})}});

// --- AI(support) — in-app smart support chat, backed by the admin knowledge base. ---
router.post('/ai/chat',async(req,res)=>{try{const {messages,language}=req.body||{};if(!Array.isArray(messages)||!messages.length)return res.status(400).json({ok:false,error:'MESSAGES_REQUIRED'});const {reply,unknownTopic}=await ai.chatSupport(messages,language||'en',knowledge.knowledgeAsPromptText());if(unknownTopic){const lastUser=[...messages].reverse().find(m=>m.role!=='assistant');knowledge.logUnknown(unknownTopic,lastUser?.content||'')}res.json({ok:true,reply})}catch(e){console.error('[AI CHAT]',e);res.status(502).json({ok:false,error:'AI_CHAT_FAILED'})}});

// --- AI5 — photo evidence check on activity/post media. ---
router.post('/ai/evidence',async(req,res)=>{try{const {imageDataUrl,activityTitle,language}=req.body||{};const out=await ai.evidence({imageDataUrl,activityTitle,language:language||'en'});res.json({ok:true,...out})}catch(e){console.error('[AI EVIDENCE]',e);res.status(502).json({ok:false,error:'AI_EVIDENCE_FAILED'})}});

// --- AI6 — model-based live translation fill-in (used as the first choice by the
// frontend's auto-translate pass; falls back to the free /translate route below). ---
router.post('/ai/translate',async(req,res)=>{try{const {texts,target}=req.body||{};if(!target) return res.status(400).json({ok:false,error:'TARGET_REQUIRED'});const out=await ai.translate({texts:Array.isArray(texts)?texts:[],target});res.json({ok:true,...out})}catch(e){console.error('[AI TRANSLATE]',e);res.status(502).json({ok:false,error:'AI_TRANSLATE_FAILED'})}});

// --- Free, keyless translation fallback (Google's unofficial "gtx" endpoint) for
// any dynamic UI text AI6 couldn't cover (e.g. TRANSLATE_AI not configured). ---
router.post('/translate',async(req,res)=>{
  try{
    const {texts,target,source}=req.body||{};
    if(!Array.isArray(texts)||!texts.length) return res.status(400).json({ok:false,error:'TEXTS_REQUIRED'});
    if(!target) return res.status(400).json({ok:false,error:'TARGET_REQUIRED'});
    const translations=await translateBatch(texts,target,source||'fa');
    res.json({ok:true,translations});
  }catch(e){console.error('[TRANSLATE ROUTE]',e);res.status(502).json({ok:false,error:'TRANSLATE_FAILED'})}
});

// --- Public bug/problem reports -> stored for admin review only. ---
router.post('/support/report',(req,res)=>{
  try{
    const {message,username,language,context}=req.body||{};
    const text=String(message||'').trim();
    if(!text) return res.status(400).json({ok:false,error:'MESSAGE_REQUIRED'});
    const list=readReports();
    list.push({id:'r_'+Date.now()+'_'+Math.random().toString(36).slice(2,8),message:text.slice(0,4000),username:String(username||'anonymous').slice(0,100),language:String(language||'').slice(0,10),context:String(context||'').slice(0,200),status:'new',createdAt:new Date().toISOString()});
    writeReports(list.slice(-500));
    res.json({ok:true});
  }catch(e){console.error('[SUPPORT REPORT]',e);res.status(500).json({ok:false,error:'REPORT_FAILED'})}
});

// --- Admin panel: session-token gated (login below). Covers the smart-support
// knowledge base + unknown-question log, user problem reports, and the AI7
// debug assistant. ---
router.post('/admin/login',(req,res)=>{
  const {username,password}=req.body||{};
  const token=adminAuth.login(username||'',password||'');
  if(!token) return res.status(401).json({ok:false,error:'INVALID_CREDENTIALS'});
  res.json({ok:true,token});
});
router.post('/admin/logout',(req,res)=>{adminAuth.logout(req.body?.adminToken||req.headers['x-admin-token']);res.json({ok:true})});
router.get('/admin/knowledge',adminAuth.requireAdmin,(req,res)=>res.json({ok:true,entries:knowledge.getKnowledge()}));
router.post('/admin/knowledge',adminAuth.requireAdmin,(req,res)=>{
  const text=(req.body?.text||'').trim();
  if(!text) return res.status(400).json({ok:false,error:'TEXT_REQUIRED'});
  res.json({ok:true,entry:knowledge.addKnowledge({text})});
});
router.delete('/admin/knowledge/:id',adminAuth.requireAdmin,(req,res)=>{knowledge.deleteKnowledge(req.params.id);res.json({ok:true})});
router.get('/admin/unknown-log',adminAuth.requireAdmin,(req,res)=>res.json({ok:true,items:knowledge.getUnknownLog(),unresolvedCount:knowledge.unresolvedCount()}));
router.post('/admin/unknown-log/:id/resolve',adminAuth.requireAdmin,(req,res)=>res.json({ok:true,item:knowledge.resolveUnknown(req.params.id)}));
router.get('/admin/reports',adminAuth.requireAdmin,(req,res)=>{res.json({ok:true,reports:readReports().slice().reverse()})});
router.post('/admin/debug',adminAuth.requireAdmin,async(req,res)=>{try{const {problem,logs}=req.body||{};if(!problem) return res.status(400).json({ok:false,error:'PROBLEM_REQUIRED'});const out=await ai.debugAnalyze({problem,logs});res.json({ok:true,...out})}catch(e){console.error('[AI DEBUG]',e);res.status(502).json({ok:false,error:'AI_DEBUG_FAILED'})}});

// --- Environmental Impact Engine. See backend/impact.js — never fabricates a
// number: any category without a cited impact factor on file in
// data/impact-factors.json comes back as NOT_SCIENTIFICALLY_CALCULABLE. ---
router.post('/impact/user',(req,res)=>{
  try{
    const {activities}=req.body||{};
    if(!Array.isArray(activities)) return res.status(400).json({ok:false,error:'ACTIVITIES_REQUIRED'});
    res.json({ok:true,impact:impact.computeUserImpact(activities)});
  }catch(e){console.error('[IMPACT USER]',e);res.status(500).json({ok:false,error:'IMPACT_CALCULATION_FAILED'})}
});
router.post('/impact/community',(req,res)=>{
  try{
    const {usersActivities}=req.body||{};
    if(!usersActivities||typeof usersActivities!=='object') return res.status(400).json({ok:false,error:'USERS_ACTIVITIES_REQUIRED'});
    res.json({ok:true,...impact.computeCommunityImpact(usersActivities)});
  }catch(e){console.error('[IMPACT COMMUNITY]',e);res.status(500).json({ok:false,error:'IMPACT_CALCULATION_FAILED'})}
});
router.get('/impact/sources',(req,res)=>{res.json({ok:true,sources:impact.getSources()})});
router.get('/impact/factors',(req,res)=>{res.json({ok:true,factors:impact.getFactors()})});

// --- SPRING Community Challenges (local prototype store, migratable to a real DB). ---
router.get('/challenges',(req,res)=>{try{res.json({ok:true,challenges:challenges.list()})}catch(e){res.status(500).json({ok:false,error:'CHALLENGES_LIST_FAILED'})}});
router.post('/challenges',(req,res)=>{try{const {name,focus,duration_days,goal,created_by}=req.body||{};if(!name||!created_by) return res.status(400).json({ok:false,error:'NAME_AND_CREATOR_REQUIRED'});res.json({ok:true,challenge:challenges.create({name,focus,duration_days,goal,created_by})})}catch(e){res.status(500).json({ok:false,error:'CHALLENGE_CREATE_FAILED'})}});
router.post('/challenges/:id/join',(req,res)=>{try{const {username}=req.body||{};if(!username) return res.status(400).json({ok:false,error:'USERNAME_REQUIRED'});const c=challenges.join(req.params.id,username);if(!c) return res.status(404).json({ok:false,error:'NOT_FOUND'});res.json({ok:true,challenge:c})}catch(e){res.status(500).json({ok:false,error:'CHALLENGE_JOIN_FAILED'})}});
router.post('/challenges/:id/leave',(req,res)=>{try{const {username}=req.body||{};if(!username) return res.status(400).json({ok:false,error:'USERNAME_REQUIRED'});const c=challenges.leave(req.params.id,username);if(!c) return res.status(404).json({ok:false,error:'NOT_FOUND'});res.json({ok:true,challenge:c})}catch(e){res.status(500).json({ok:false,error:'CHALLENGE_LEAVE_FAILED'})}});
router.post('/challenges/:id/log',(req,res)=>{try{const {username,activityTitle,category}=req.body||{};if(!username) return res.status(400).json({ok:false,error:'USERNAME_REQUIRED'});const c=challenges.logActivity(req.params.id,{username,activityTitle,category});if(!c) return res.status(404).json({ok:false,error:'NOT_FOUND_OR_NOT_A_PARTICIPANT'});res.json({ok:true,challenge:c})}catch(e){res.status(500).json({ok:false,error:'CHALLENGE_LOG_FAILED'})}});

module.exports=router;
