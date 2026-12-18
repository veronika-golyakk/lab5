exports.allAccess = (req, res) => {
  res.status(200).send("Public Content (Lab 4).");
};

exports.userBoard = (req, res) => {
  res.status(200).send("User Content (Protected by Access Token).");
};

exports.adminBoard = (req, res) => {
  res
    .status(200)
    .send("Admin Content (Protected by Access Token + Admin Role).");
};
