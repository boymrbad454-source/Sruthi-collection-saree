require('dotenv').config();
const fs=require('fs'),path=require('path');const express=require('express'),helmet=require('helmet'),rateLimit=require('express-rate-limit');
const Database=require('better-sqlite3'),bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken'),crypto=require('crypto');
const {PORT=3000,BASE_URL='http://localhost:3000',JWT_SECRET,PHONEPE_ENV='sandbox',PHONEPE_CLIENT_ID,PHONEPE_CLIENT_SECRET,PHONEPE_CLIENT_VERSION='1'}=process.env;
if(!JWT_SECRET){console.error('Set JWT_SECRET in .env');process.exit(1);}
const db=new Database(process.env.DB_PATH||'store.db');db.pragma('journal_mode=WAL');
db.exec(`CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,category TEXT,price INTEGER,fabric TEXT,description TEXT,color TEXT,color2 TEXT,image TEXT DEFAULT '',is_new INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,phone TEXT,password TEXT);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,user_id INTEGER,items TEXT,total INTEGER,address TEXT,status TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,name TEXT,email TEXT,message TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
if(!db.prepare('SELECT COUNT(*) c FROM products').get().c){
 const P=[['Kanchipuram Royal Zari','silk',18500,'Pure Kanchipuram silk','Handwoven pure zari border with temple motifs.','#8e1b3a','#d4af37',1],
 ['Mysore Silk Sunrise','silk',9800,'Mysore crepe silk','Light, fluid drape with a gold line border.','#e0a526','#7a1f2b',0],
 ['Banarasi Gold Brocade','silk',14200,'Banarasi silk','Intricate brocade pallu woven in gold thread.','#1f4e5f','#d4af37',1],
 ['Pochampally Ikat Ivory','silk',7600,'Ikat silk','Geometric ikat in ivory and wine.','#f1e6cf','#9a2a4a',0],
 ['Organza Rose Petal','designer',8900,'Organza','Sheer organza with hand-embroidered florals.','#e8a0b4','#fff3d6',1],
 ['Sequin Midnight Gala','designer',12500,'Georgette','Sequin-work saree for evening celebrations.','#14213d','#d4af37',1],
 ['Pastel Pearl Net','designer',10400,'Net','Pearl-detailed net with satin blouse piece.','#cfe3df','#d4af37',0],
 ['Ruby Ruffle Drape','designer',9300,'Chiffon','Ruffled pallu with contemporary cut.','#b3132f','#f4d58d',0],
 ['Bridal Crimson Kanchi','wedding',32000,'Kanchipuram silk','Heavy bridal silk with full gold zari work.','#a30f2d','#d4af37',1],
 ['Temple Gold Muhurtham','wedding',27500,'Silk','Auspicious gold with maroon border.','#d9a521','#6d0f24',0],
 ['Emerald Reception Saree','wedding',21800,'Silk blend','Emerald silk with antique gold border.','#0f5d46','#d4af37',1],
 ['Blush Engagement Silk','wedding',19900,'Soft silk','Blush pink with delicate zari buttas.','#efb8c4','#b8892b',0]];
 const s=db.prepare('INSERT INTO products(name,category,price,fabric,description,color,color2,is_new) VALUES(?,?,?,?,?,?,?,?)');P.forEach(p=>s.run(...p));}
const app=express();app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:{directives:{upgradeInsecureRequests:null,defaultSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com"],fontSrc:["https://fonts.gstatic.com"],imgSrc:["'self'","data:","https:"],scriptSrc:["'self'"],scriptSrcAttr:["'none'"]}}}));
app.use(express.json({limit:'20kb'}));app.use(express.static('public'));
const auth=(q,r,n)=>{try{q.user=jwt.verify((q.headers.authorization||'').replace('Bearer ',''),JWT_SECRET);n();}catch{r.status(401).json({error:'Please log in'});}};
const lim=rateLimit({windowMs:15*60*1000,max:30});
const tok=u=>jwt.sign({id:u.id,name:u.name},JWT_SECRET,{expiresIn:'7d'});
const withImg=a=>a.map(p=>{for(const e of['jpg','jpeg','webp','png'])if(fs.existsSync(path.join(__dirname,'public/images','p'+p.id+'.'+e)))return{...p,image:'/images/p'+p.id+'.'+e};return p;});
const DEMO=!(PHONEPE_CLIENT_ID&&PHONEPE_CLIENT_SECRET);
app.get('/healthz',(q,r)=>r.send('ok'));app.get('/api/config',(q,r)=>r.json({demo:DEMO}));
app.get('/api/products',(q,r)=>{const c=q.query.category;r.json(withImg(c?db.prepare('SELECT * FROM products WHERE category=?').all(c):q.query.new?db.prepare('SELECT * FROM products WHERE is_new=1').all():db.prepare('SELECT * FROM products').all()));});
app.get('/api/products/:id',(q,r)=>{const p=db.prepare('SELECT * FROM products WHERE id=?').get(q.params.id);p?r.json(withImg([p])[0]):r.status(404).json({error:'Not found'});});
app.post('/api/register',lim,(q,r)=>{const{name,email,phone,password}=q.body||{};
 if(!name||!/^\S+@\S+\.\S+$/.test(email||'')||(password||'').length<8)return r.status(400).json({error:'Enter name, valid email and a password of 8+ characters'});
 try{const i=db.prepare('INSERT INTO users(name,email,phone,password) VALUES(?,?,?,?)').run(name,email.toLowerCase(),phone||'',bcrypt.hashSync(password,10));
 r.json({token:tok({id:i.lastInsertRowid,name}),name});}catch{r.status(409).json({error:'Email already registered'});}});
app.post('/api/login',lim,(q,r)=>{const u=db.prepare('SELECT * FROM users WHERE email=?').get(((q.body||{}).email||'').toLowerCase());
 if(!u||!bcrypt.compareSync((q.body||{}).password||'',u.password))return r.status(401).json({error:'Wrong email or password'});r.json({token:tok(u),name:u.name});});
app.get('/api/orders',auth,(q,r)=>r.json(db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created DESC').all(q.user.id).map(o=>({...o,items:JSON.parse(o.items)}))));
app.post('/api/contact',lim,(q,r)=>{const{name,email,message}=q.body||{};if(!name||!email||!message)return r.status(400).json({error:'Fill all fields'});db.prepare('INSERT INTO messages(name,email,message) VALUES(?,?,?)').run(name,email,message);r.json({ok:true});});
// ---- PhonePe (credentials only ever read from server env) ----
const PP=PHONEPE_ENV==='production'?{auth:'https://api.phonepe.com/apis/identity-manager',pg:'https://api.phonepe.com/apis/pg'}:{auth:'https://api-preprod.phonepe.com/apis/pg-sandbox',pg:'https://api-preprod.phonepe.com/apis/pg-sandbox'};
let cache={t:null,exp:0};
async function ppToken(){if(cache.t&&Date.now()<cache.exp)return cache.t;
 const r=await fetch(PP.auth+'/v1/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:PHONEPE_CLIENT_ID,client_version:PHONEPE_CLIENT_VERSION,client_secret:PHONEPE_CLIENT_SECRET,grant_type:'client_credentials'})});
 const j=await r.json();if(!j.access_token)throw new Error('PhonePe auth failed');cache={t:j.access_token,exp:(j.expires_at?j.expires_at*1000:Date.now()+3e5)-6e4};return cache.t;}
app.post('/api/checkout',auth,async(q,res)=>{try{
 const{items,address}=q.body||{};if(!Array.isArray(items)||!items.length||!address||!address.line||!address.phone)return res.status(400).json({error:'Add items and a delivery address'});
 let total=0;const lines=[];for(const it of items){const p=db.prepare('SELECT * FROM products WHERE id=?').get(it.id),n=Math.min(Math.max(+it.qty|0,1),10);if(!p)continue;total+=p.price*n;lines.push({id:p.id,name:p.name,price:p.price,qty:n});}
 if(!lines.length)return res.status(400).json({error:'Cart is empty'});
 const id='SCS'+Date.now()+crypto.randomBytes(3).toString('hex');
 db.prepare('INSERT INTO orders(id,user_id,items,total,address,status) VALUES(?,?,?,?,?,?)').run(id,q.user.id,JSON.stringify(lines),total,JSON.stringify(address),'PENDING');
 if(DEMO){db.prepare("UPDATE orders SET status='DEMO-PAID' WHERE id=?").run(id);return res.json({redirectUrl:'/#/orders',demo:true});}
 const t=await ppToken();const r=await fetch(PP.pg+'/checkout/v2/pay',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'O-Bearer '+t},
  body:JSON.stringify({merchantOrderId:id,amount:total*100,paymentFlow:{type:'PG_CHECKOUT',message:'Sruthi Collection Saree order',merchantUrls:{redirectUrl:BASE_URL+'/api/payment/return?orderId='+id}}})});
 const j=await r.json();if(!j.redirectUrl)throw new Error('PhonePe order failed');res.json({redirectUrl:j.redirectUrl});
}catch(e){console.error(e.message);res.status(500).json({error:'Payment could not start. Please try again.'});}});
// Always verify the payment status server-side; never trust the browser redirect.
app.get('/api/payment/return',async(q,res)=>{try{const t=await ppToken();
 const r=await fetch(PP.pg+'/checkout/v2/order/'+encodeURIComponent(q.query.orderId)+'/status',{headers:{Authorization:'O-Bearer '+t}});const j=await r.json();
 const st={COMPLETED:'PAID',FAILED:'FAILED'}[j.state]||'PENDING';db.prepare("UPDATE orders SET status=? WHERE id=? AND status NOT IN ('PAID','DEMO-PAID')").run(st,q.query.orderId);}catch(e){console.error(e.message);}
 res.redirect('/#/orders');});
app.listen(PORT,()=>console.log('Sruthi Collection Saree running on '+BASE_URL));
