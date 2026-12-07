const crypto=require('node:crypto');
const {db}=require('../db');
const [,,rawUsername,password,role='records',...displayParts]=process.argv;
const username=String(rawUsername||'').trim().toLowerCase();
const displayName=displayParts.join(' ').trim()||username;
const roles=['administrator','clinician','nurse','laboratory','pharmacist','records','manager','programme-officer'];
if(!username||!password||password.length<12||!roles.includes(role)){console.error('Usage: npm run user:create -- <username> <password-at-least-12-characters> <role> <display name>');console.error(`Roles: ${roles.join(', ')}`);process.exit(1)}
const salt=crypto.randomBytes(16).toString('hex');const hash=crypto.scryptSync(password,salt,64).toString('hex');
try{db.prepare('INSERT INTO users(username,display_name,role,salt,password_hash) VALUES(?,?,?,?,?)').run(username,displayName,role,salt,hash);console.log(`Created ${role} account: ${username}`)}catch(e){console.error(e.message);process.exit(1)}
