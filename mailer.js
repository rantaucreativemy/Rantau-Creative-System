const nodemailer = require("nodemailer");
async function sendMail({to,subject,text}) {
 if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
 const transporter = nodemailer.createTransport({
  host:process.env.SMTP_HOST, port:Number(process.env.SMTP_PORT||587),
  secure:String(process.env.SMTP_SECURE)==="true",
  auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
 });
 await transporter.sendMail({from:process.env.SMTP_FROM||process.env.SMTP_USER,to,subject,text});
 return true;
}
module.exports = {sendMail};
