const jwt = require("jsonwebtoken");
function requireAuth(req,res,next) {
 const token = (req.headers.authorization || "").replace(/^Bearer\s+/i,"");
 if (!token) return res.status(401).json({error:"Sila login semula."});
 try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
 catch { return res.status(401).json({error:"Sesi tamat. Sila login semula."}); }
}
module.exports = { requireAuth };
