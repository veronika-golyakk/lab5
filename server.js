require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./models");
const Role = db.role;

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Синхронизация БД
db.sequelize.sync().then(() => {
  console.log("Drop and Resync Database with { force: true }");
  initialRoles();
});

app.get("/", (req, res) => {
  res.json({ message: "Test lab 4 JWT Auth is running!" });
});

require("./routes/auth.routes")(app);
require("./routes/user.routes")(app);

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}.`);
});

function initialRoles() {
  Role.create({ id: 1, name: "user" });
  Role.create({ id: 2, name: "admin" });
}
