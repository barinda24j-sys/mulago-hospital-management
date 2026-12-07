const express=require('express');
const session=require('express-session');
const rateLimit=require('express-rate-limit');
const helmet=require('helmet');
const crypto=require('node:crypto');
const path=require('node:path');
const {db}=require('./db');
const app=express();
const PORT=Number(process.env.PORT||4173);
const COOKIE_SECRET=process.env.SESSION_SECRET;
if(process.env.NODE_ENV==='production'&&!COOKIE_SECRET)throw new Error('SESSION_SECRET must be set in production.');
if(!COOKIE_SECRET)console.warn('WARNING: Set SESSION_SECRET before deployment; this generated secret invalidates sessions on restart.');
const secret=COOKIE_SECRET||crypto.randomBytes(48).toString('hex');
const COLLECTIONS=['patients','wards','queue','encounters','labs','medicines','dispensings','appointments','maternal','programmes','referrals','staff','activity'];
const ROLES={
 administrator:COLLECTIONS,
 clinician:['patients','wards','queue','encounters','labs','appointments','maternal','programmes','referrals','staff','activity'],
 nurse:['patients','wards','queue','encounters','labs','appointments','maternal','referrals','staff','activity'],
 laboratory:['patients','labs','activity'],
 pharmacist:['patients','medicines','dispensings','activity'],
 records:['patients','wards','queue','appointments','referrals','activity'],
 manager:COLLECTIONS.filter(x=>x!=='programmes'),
 'programme-officer':['patients','programmes','appointments','activity']
};
const defaults=Object.fromEntries(COLLECTIONS.map(k=>[k,[]]));
const getCollection=db.prepare('SELECT payload FROM collections WHERE name=?');
const putCollection=db.prepare(`INSERT INTO collections(name,payload,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(name) DO UPDATE SET payload=excluded.payload,updated_at=CURRENT_TIMESTAMP`);
for(const [name,value] of Object.entries(defaults))if(!getCollection.get(name))putCollection.run(name,JSON.stringify(value));
class SqliteSessionStore extends session.Store {
 get(sid,cb){try{const row=db.prepare('SELECT sess,expire FROM sessions WHERE sid=?').get(sid);if(!row||row.expire<Date.now()){if(row)db.prepare('DELETE FROM sessions WHERE sid=?').run(sid);return cb(null,null)}cb(null,JSON.parse(row.sess))}catch(e){cb(e)}}
 set(sid,sess,cb=()=>{}){try{db.prepare('INSERT OR REPLACE INTO sessions(sid,sess,expire) VALUES(?,?,?)').run(sid,JSON.stringify(sess),Number(sess.cookie?.expires?new Date(sess.cookie.expires).getTime():Date.now()+86400000));cb()}catch(e){cb(e)}}
 destroy(sid,cb=()=>{}){try{db.prepare('DELETE FROM sessions WHERE sid=?').run(sid);cb()}catch(e){cb(e)}}
 touch(sid,sess,cb=()=>{}){try{db.prepare('UPDATE sessions SET expire=? WHERE sid=?').run(Number(sess.cookie?.expires?new Date(sess.cookie.expires).getTime():Date.now()+86400000),sid);cb()}catch(e){cb(e)}}
}
function audit(req,action,collection,detail=''){db.prepare('INSERT INTO audit_log(user_id,username,action,collection,detail) VALUES(?,?,?,?,?)').run(req.session.user.id,req.session.user.username,action,collection,detail.slice(0,240))}
function allowed(req,collection){return ROLES[req.session.user.role]?.includes(collection)}
function auth(req,res,next){if(!req.session?.user)return res.status(401).json({error:'Please sign in.'});next()}
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],scriptSrc:["'self'"],imgSrc:["'self'","data:"],connectSrc:["'self'"],objectSrc:["'none'"],baseUri:["'self'"]}}}));
app.use(express.json({limit:'1mb'}));
app.use(session({name:'mulago.sid',secret,resave:false,saveUninitialized:false,store:new SqliteSessionStore(),cookie:{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:8*60*60*1000}}));
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:true,legacyHeaders:false,message:{error:'Too many sign-in attempts. Try again later.'}});
app.get('/api/session',(req,res)=>res.json({authenticated:!!req.session.user,user:req.session.user||null}));
app.post('/api/login',loginLimiter,(req,res,next)=>{const origin=req.get('origin');if(origin&&origin!==`${req.protocol}://${req.get('host')}`)return res.status(403).json({error:'Invalid request origin.'});const username=String(req.body?.username||'').trim().toLowerCase();const password=String(req.body?.password||'');const user=db.prepare('SELECT id,username,display_name,role,salt,password_hash,active FROM users WHERE username=?').get(username);const salt=user?.salt||'constant-time-fallback';const candidate=crypto.scryptSync(password,salt,64);const expected=user?Buffer.from(user.password_hash,'hex'):crypto.randomBytes(64);const valid=user&&user.active&&candidate.length===expected.length&&crypto.timingSafeEqual(candidate,expected);if(!valid)return res.status(401).json({error:'Invalid username or password.'});req.session.regenerate(err=>{if(err)return next(err);req.session.user={id:user.id,username:user.username,name:user.display_name,role:user.role};req.session.save(err2=>{if(err2)return next(err2);audit(req,'sign_in',null,'Successful sign-in');res.json({user:req.session.user})})})});
app.post('/api/logout',auth,(req,res)=>{audit(req,'sign_out',null,'Signed out');req.session.destroy(()=>{res.clearCookie('mulago.sid',{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production'});res.json({ok:true})})});
app.get('/api/bootstrap',auth,(req,res)=>{const data={};for(const name of COLLECTIONS){if(!allowed(req,name)){data[name]=[];continue}const row=getCollection.get(name);try{data[name]=JSON.parse(row.payload)}catch{data[name]=[]}}res.json({data,user:req.session.user,collections:COLLECTIONS.filter(k=>allowed(req,k))})});
app.get('/api/data/:collection',auth,(req,res)=>{const name=req.params.collection;if(!COLLECTIONS.includes(name))return res.status(404).json({error:'Unknown collection.'});if(!allowed(req,name))return res.status(403).json({error:'Your role cannot access this data.'});res.json({data:JSON.parse(getCollection.get(name).payload)})});
app.put('/api/data/:collection',auth,(req,res)=>{const origin=req.get('origin');if(origin&&origin!==`${req.protocol}://${req.get('host')}`)return res.status(403).json({error:'Invalid request origin.'});const name=req.params.collection;if(!COLLECTIONS.includes(name))return res.status(404).json({error:'Unknown collection.'});if(!allowed(req,name))return res.status(403).json({error:'Your role cannot change this data.'});if(!Array.isArray(req.body?.data))return res.status(400).json({error:'Expected a data array.'});if(req.body.data.length>10000)return res.status(413).json({error:'Collection is too large.'});const payload=JSON.stringify(req.body.data);if(Buffer.byteLength(payload)>900000)return res.status(413).json({error:'Collection exceeds storage limit.'});try{const previous=getCollection.get(name).payload;putCollection.run(name,payload);audit(req,'collection_updated',name,`${req.body.data.length} records; ${previous===payload?'unchanged':'saved'}`);res.json({ok:true,updatedAt:new Date().toISOString()})}catch(e){res.status(500).json({error:'Could not save records.'})}});
app.get('/api/audit',auth,(req,res)=>{if(!['administrator','manager'].includes(req.session.user.role))return res.status(403).json({error:'Administrator or manager role required.'});const limit=Math.min(250,Math.max(1,Number(req.query.limit)||100));res.json({events:db.prepare('SELECT username,action,collection,detail,created_at AS createdAt FROM audit_log ORDER BY id DESC LIMIT ?').all(limit)})});
app.use(express.static(path.join(__dirname),{extensions:['html'],index:'index.html',maxAge:process.env.NODE_ENV==='production'?'1h':0}));
app.use((err,req,res,next)=>{console.error(err);if(res.headersSent)return next(err);res.status(500).json({error:'Unexpected server error.'})});
app.listen(PORT,'0.0.0.0',()=>console.log(`Mulago HMS listening on port ${PORT}`));
