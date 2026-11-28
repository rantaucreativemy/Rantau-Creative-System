const express=require("express"),{z}=require("zod"),{pool}=require("../db"),{sendMail}=require("../mailer"),{requireAuth}=require("../middleware");
const router=express.Router();
const schema=z.object({
 customerName:z.string().min(2).max(120),customerEmail:z.string().email(),
 customerPhone:z.string().max(40).optional().default(""),company:z.string().max(120).optional().default(""),
 serviceType:z.string().min(2).max(120),description:z.string().min(5).max(5000),
 quantity:z.number().int().min(1).max(10000).default(1),requestedDeadline:z.string().optional().nullable()
});
router.post("/",async(req,res,next)=>{const c=await pool.connect();try{
 const b=schema.parse(req.body);await c.query("BEGIN");
 const cr=await c.query(`INSERT INTO customers(name,email,phone,company) VALUES($1,$2,$3,$4)
 ON CONFLICT ((LOWER(email))) DO UPDATE SET name=EXCLUDED.name,phone=EXCLUDED.phone,company=EXCLUDED.company RETURNING id`,
 [b.customerName,b.customerEmail,b.customerPhone,b.company]);
 const no=`RC-${new Date().getFullYear()}-${Date.now().toString().slice(-7)}`;
 const r=await c.query(`INSERT INTO orders(order_number,customer_id,customer_name,customer_email,customer_phone,company,service_type,description,quantity,requested_deadline)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,order_number,status`,
 [no,cr.rows[0].id,b.customerName,b.customerEmail,b.customerPhone,b.company,b.serviceType,b.description,b.quantity,b.requestedDeadline||null]);
 await c.query("INSERT INTO order_events(order_id,event_type,message) VALUES($1,'order_created','Pesanan baharu diterima daripada website')",[r.rows[0].id]);
 await c.query("COMMIT");
 let notified=false;try{notified=await sendMail({to:process.env.ADMIN_EMAIL,subject:`Pesanan baharu ${no} — RANTAU CREATIVE`,text:`Pesanan baharu diterima.\nNo: ${no}\nNama: ${b.customerName}\nE-mel: ${b.customerEmail}\nTelefon: ${b.customerPhone}\nServis: ${b.serviceType}\nKuantiti: ${b.quantity}\nButiran: ${b.description}`})}catch(e){console.error(e.message)}
 res.status(201).json({message:"Pesanan berjaya dihantar.",order:r.rows[0],adminEmailNotificationSent:notified});
 }catch(e){await c.query("ROLLBACK").catch(()=>{});next(e)}finally{c.release()}});
router.get("/",requireAuth,async(req,res,next)=>{try{
 const r=await pool.query(`SELECT * FROM orders WHERE ($1::text IS NULL OR status=$1)
 AND ($2::text IS NULL OR order_number ILIKE '%'||$2||'%' OR customer_name ILIKE '%'||$2||'%' OR customer_email ILIKE '%'||$2||'%')
 ORDER BY created_at DESC LIMIT 500`,[req.query.status||null,req.query.q||null]);res.json({orders:r.rows});
 }catch(e){next(e)}});
router.patch("/:id/status",requireAuth,async(req,res,next)=>{try{
 const b=z.object({status:z.enum(["new","reviewing","quoted","awaiting_payment","paid","in_production","ready","completed","cancelled"]),quotedAmount:z.number().nonnegative().optional(),finalAmount:z.number().nonnegative().optional(),adminNotes:z.string().max(5000).optional()}).parse(req.body);
 const r=await pool.query(`UPDATE orders SET status=$1,quoted_amount=COALESCE($2,quoted_amount),final_amount=COALESCE($3,final_amount),admin_notes=COALESCE($4,admin_notes),updated_at=NOW() WHERE id=$5 RETURNING *`,
 [b.status,b.quotedAmount??null,b.finalAmount??null,b.adminNotes??null,req.params.id]);
 if(!r.rowCount)return res.status(404).json({error:"Pesanan tidak dijumpai."});
 await pool.query("INSERT INTO order_events(order_id,actor_user_id,event_type,message) VALUES($1,$2,'status_changed',$3)",[req.params.id,req.user.sub,`Status ditukar kepada ${b.status}`]);
 res.json({order:r.rows[0]});
 }catch(e){next(e)}});
module.exports=router;
