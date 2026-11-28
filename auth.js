const express=require("express"),bcrypt=require("bcryptjs"),jwt=require("jsonwebtoken");
const {z}=require("zod"),{pool}=require("../db"),{requireAuth}=require("../middleware");
const router=express.Router();
router.post("/login",async(req,res,next)=>{try{
 const b=z.object({email:z.string().email(),password:z.string().min(8)}).parse(req.body);
 const r=await pool.query("SELECT * FROM users WHERE LOWER(email)=LOWER($1)",[b.email]),u=r.rows[0];
 if(!u||!u.active||!(await bcrypt.compare(b.password,u.password_hash))) return res.status(401).json({error:"E-mel atau kata laluan tidak tepat."});
 const token=jwt.sign({sub:u.id,name:u.name,email:u.email,role:u.role},process.env.JWT_SECRET,{expiresIn:"8h"});
 res.json({token,user:{id:u.id,name:u.name,email:u.email,role:u.role}});
 }catch(e){next(e)}});
router.post("/bootstrap-owner",async(req,res,next)=>{try{
 if(!process.env.BOOTSTRAP_SECRET||req.headers["x-bootstrap-secret"]!==process.env.BOOTSTRAP_SECRET) return res.status(404).json({error:"Not found"});
 const count=await pool.query('SELECT COUNT(*)::int AS total FROM users');
 if(count.rows[0].total>0) return res.status(409).json({error:'Akaun pemilik pertama telah diwujudkan.'});
 const b=z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(12)}).parse(req.body);
 const hash=await bcrypt.hash(b.password,12);
 const r=await pool.query("INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'owner') RETURNING id,name,email,role",[b.name,b.email,hash]);
 res.status(201).json({user:r.rows[0]});
 }catch(e){next(e)}});
router.get("/me",requireAuth,(req,res)=>res.json({user:req.user}));
module.exports=router;
