const express=require("express"),{z}=require("zod"),{pool}=require("../db"),{sendMail}=require("../mailer"),{requireAuth}=require("../middleware");
const router=express.Router();
router.post("/:orderNumber/receipt-email-sent",async(req,res,next)=>{try{
 const b=z.object({customerEmail:z.string().email(),claimedAmount:z.number().positive().optional(),method:z.string().max(80).optional(),transactionReference:z.string().max(160).optional()}).parse(req.body);
 const f=await pool.query("SELECT * FROM orders WHERE order_number=$1",[req.params.orderNumber]),o=f.rows[0];
 if(!o)return res.status(404).json({error:"Pesanan tidak dijumpai."});
 if(b.customerEmail.toLowerCase()!==o.customer_email.toLowerCase())return res.status(403).json({error:"E-mel tidak sepadan."});
 await pool.query(`INSERT INTO payment_records(order_id,method,expected_amount,claimed_amount,transaction_reference,receipt_email,status) VALUES($1,$2,$3,$4,$5,$6,'receipt_emailed')`,
 [o.id,b.method||null,o.final_amount||o.quoted_amount,b.claimedAmount||null,b.transactionReference||null,b.customerEmail]);
 await pool.query("UPDATE orders SET payment_status='receipt_emailed',updated_at=NOW() WHERE id=$1",[o.id]);
 await pool.query("INSERT INTO order_events(order_id,event_type,message) VALUES($1,'receipt_email_reported','Pelanggan memaklumkan resit telah dihantar melalui e-mel')",[o.id]);
 try{await sendMail({to:process.env.ADMIN_EMAIL,subject:`Resit untuk disemak — ${o.order_number}`,text:`Pelanggan memaklumkan resit dihantar melalui e-mel.\nPesanan: ${o.order_number}\nE-mel: ${b.customerEmail}\nJumlah dinyatakan: RM ${b.claimedAmount||"Tidak dinyatakan"}\nSila semak transaksi sebenar dalam GXBank.`})}catch(e){console.error(e.message)}
 res.status(201).json({message:"Makluman resit direkodkan. Ini BUKAN pengesahan wang diterima.",paymentStatus:"receipt_emailed"});
 }catch(e){next(e)}});
router.get("/",requireAuth,async(req,res,next)=>{try{
 const r=await pool.query(`SELECT p.*,o.order_number,o.customer_name,o.customer_email FROM payment_records p JOIN orders o ON o.id=p.order_id ORDER BY p.created_at DESC LIMIT 500`);
 res.json({payments:r.rows});
 }catch(e){next(e)}});
router.patch("/:id/verify",requireAuth,async(req,res,next)=>{try{
 const b=z.object({decision:z.enum(["verified","rejected"]),adminNote:z.string().max(2000).optional()}).parse(req.body);
 const r=await pool.query("UPDATE payment_records SET status=$1,verified_by=$2,verified_at=NOW(),admin_note=$3 WHERE id=$4 RETURNING *",[b.decision,req.user.sub,b.adminNote||null,req.params.id]);
 if(!r.rowCount)return res.status(404).json({error:"Rekod bayaran tidak dijumpai."});
 const p=r.rows[0];await pool.query("UPDATE orders SET payment_status=$1,status=CASE WHEN $1='verified' THEN 'paid' ELSE status END,updated_at=NOW() WHERE id=$2",[b.decision,p.order_id]);
 await pool.query("INSERT INTO audit_logs(user_id,action,entity_type,entity_id,details,ip_address) VALUES($1,$2,'payment',$3,$4,$5)",[req.user.sub,b.decision,p.id,JSON.stringify({adminNote:b.adminNote||null}),req.ip]);
 res.json({payment:p});
 }catch(e){next(e)}});
module.exports=router;
