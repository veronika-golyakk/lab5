const db = require("../models");
const User = db.user;

const checkDuplicateUsernameOrEmail = async (req, res, next) => {
  try {
    const usernameExists = await User.findOne({
      where: { username: req.body.username },
    });
    if (usernameExists) {
      return res
        .status(400)
        .send({ message: "Failed! Username is already in use!" });
    }

    const emailExists = await User.findOne({
      where: { email: req.body.email },
    });
    if (emailExists) {
      return res
        .status(400)
        .send({ message: "Failed! Email is already in use!" });
    }
    next();
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};

const checkRolesExisted = (req, res, next) => {
  if (req.body.roles) {
    for (let i = 0; i < req.body.roles.length; i++) {
      if (!db.ROLES.includes(req.body.roles[i])) {
        return res
          .status(400)
          .send({
            message: `Failed! Role does not exist = ${req.body.roles[i]}`,
          });
      }
    }
  }
  next();
};

module.exports = { checkDuplicateUsernameOrEmail, checkRolesExisted };
