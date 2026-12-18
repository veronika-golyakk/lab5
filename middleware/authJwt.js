const jwt = require("jsonwebtoken");
const config = require("../config/auth.config.js");
const db = require("../models");
const User = db.user;

const verifyToken = (req, res, next) => {
  let token = req.headers["x-access-token"];

  if (!token) {
    return res.status(403).send({ message: "No token provided!" });
  }

  jwt.verify(
    token,
    config.secret,
    { algorithms: ["HS256"] },
    (err, decoded) => {
      if (err instanceof jwt.TokenExpiredError) {
        return res.status(401).send({ message: "TOKEN_EXPIRED" });
      }
      if (err) {
        return res.status(401).send({ message: "Unauthorized!" });
      }

      if (decoded.type !== "access") {
        return res.status(401).send({ message: "Invalid token type!" });
      }

      req.userId = decoded.id;
      next();
    },
  );
};

const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.userId);
    if (!user) return res.status(404).send({ message: "User not found." });

    const roles = await user.getRoles();
    if (roles.some((role) => role.name === "admin")) {
      return next();
    }
    res.status(403).send({ message: "Require Admin Role!" });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};

module.exports = { verifyToken, isAdmin };
