require("dotenv").config();
const express=require("express"),path=require("path"),cors=require("cors"),helmet=require("helmet"),rateLimit=require("express-rate-limit");
const {pool}=require("./db"),auth=require("./routes/auth"),orders=require("./routes/orders"),payments=require("./routes/payments"),{requireAuth}=require("./middleware");
const app=express();app.set("trust proxy",1);
app.use(helmet({contentSecurityPolicy:false}));
const origins=(process.env.CORS_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
app.use(cors({origin(origin,cb){if(!origin||!origins.length||origins.includes(origin))return cb(null,true);cb(new Error("Origin tidak dibenarkan."));}}));
app.use(express.json({limit:"1mb"}));app.use(express.static(path.join(__dirname,"..","public")));
app.use(rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:true,legacyHeaders:false}));
app.get("/api/health",async(req,res)=>{try{await pool.query("SELECT 1");res.json({ok:true,database:"connected"})}catch(e){res.status(503).json({ok:false,database:"unavailable"})}});
app.use("/api/auth",auth);app.use("/api/orders",orders);app.use("/api/payments",payments);
app.get("/api/rcms/sync",requireAuth,async(req,res,next)=>{try{
 const [o,p]=await Promise.all([pool.query("SELECT * FROM orders ORDER BY updated_at DESC LIMIT 500"),pool.query("SELECT p.*,o.order_number,o.customer_name FROM payment_records p JOIN orders o ON o.id=p.order_id ORDER BY p.created_at DESC LIMIT 500")]);
 res.json({generatedAt:new Date().toISOString(),orders:o.rows,payments:p.rows});
 }catch(e){next(e)}});
app.use((e,req,res,next)=>{if(e.name==="ZodError")return res.status(400).json({error:"Maklumat tidak sah.",details:e.issues});console.error(e);res.status(500).json({error:"Ralat pelayan. Sila cuba lagi."})});
app.listen(Number(process.env.PORT||3000),"0.0.0.0",()=>console.log("RANTAU CREATIVE berjalan pada port "+(process.env.PORT||3000)));
