const db = require("../models");
const config = require("../config/auth.config");
const emailConfig = require("../config/email.config");
const User = db.user;
const Role = db.role;
const Op = db.Sequelize.Op;

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

// Настройка транспорта для отправки email
const transporter = nodemailer.createTransport({
  host: emailConfig.host,
  port: emailConfig.port,
  secure: false,
  auth: {
    user: emailConfig.user,
    pass: emailConfig.pass,
  },
});

const sendNotification = async (action, username, email) => {
  const timestamp = new Date().toLocaleString("ru-RU");

  // 1. Запись в лог-файл
  const logMessage = `[${timestamp}] УВЕДОМЛЕНИЕ: Пользователь "${username}" выполнил действие: ${action}\n`;
  console.log(logMessage.trim());

  const logPath = path.join(__dirname, "..", "notifications.log");
  fs.appendFileSync(logPath, logMessage, "utf8");

  // 2. Отправка email
  if (emailConfig.user && emailConfig.pass) {
    const mailOptions = {
      from: `"Система безопасности" <${emailConfig.user}>`,
      to: email,
      subject: `🔔 Уведомление безопасности: ${action}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Уведомление безопасности</h2>
          <p>Здравствуйте, <strong>${username}</strong>!</p>
          <p>Зафиксировано действие в вашей учётной записи:</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-left: 4px solid #007bff; margin: 20px 0;">
            <p style="margin: 0;"><strong>Действие:</strong> ${action}</p>
            <p style="margin: 10px 0 0 0;"><strong>Время:</strong> ${timestamp}</p>
          </div>
          <p style="color: #666; font-size: 14px;">
            Если это были не вы, немедленно смените пароль и свяжитесь с поддержкой.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">
            Это автоматическое уведомление системы безопасности.
          </p>
        </div>
      `,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log(`✅ Email отправлен на ${email}`);
      console.log(`📧 Предпросмотр: ${nodemailer.getTestMessageUrl(info)}`);
    } catch (error) {
      console.error("❌ Ошибка отправки email:", error.message);
    }
  }
};

// Генерация данных refresh-токена
const generateRefreshTokenData = () => {
  const rawToken = crypto.randomBytes(40).toString("hex");
  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  return { rawToken, hash, expiresAt };
};

exports.signup = async (req, res) => {
  try {
    const user = await User.create({
      username: req.body.username,
      email: req.body.email,
      password: bcrypt.hashSync(req.body.password, 8),
    });

    if (req.body.roles) {
      const roles = await Role.findAll({
        where: { name: { [Op.or]: req.body.roles } },
      });
      await user.setRoles(roles);
    } else {
      await user.setRoles([1]);
    }

    res.status(201).send({ message: "User registered successfully!" });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};

exports.signin = async (req, res) => {
  try {
    const user = await User.findOne({ where: { username: req.body.username } });
    if (!user) {
      return res.status(404).send({ message: "User Not found." });
    }

    const passwordIsValid = bcrypt.compareSync(
      req.body.password,
      user.password,
    );
    if (!passwordIsValid) {
      return res.status(401).send({ message: "Invalid Password!" });
    }

    const roles = await user.getRoles();
    const authorities = roles.map((role) => "ROLE_" + role.name.toUpperCase());

    const accessToken = jwt.sign(
      {
        id: user.id,
        name: user.username,
        roles: authorities,
        type: "access",
      },
      config.secret,
      { algorithm: "HS256", expiresIn: 900 },
    );

    const refreshData = generateRefreshTokenData();
    user.refreshTokenHash = refreshData.hash;
    user.refreshTokenExpiresAt = refreshData.expiresAt;
    await user.save();

    await sendNotification(
      "Вход в систему (выдача новой пары токенов)",
      user.username,
      user.email,
    );

    res.status(200).send({
      id: user.id,
      username: user.username,
      email: user.email,
      roles: authorities,
      accessToken: accessToken,
      refreshToken: refreshData.rawToken,
    });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};

exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).send({ message: "Refresh token is required!" });
    }

    const providedHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");
    const user = await User.findOne({
      where: { refreshTokenHash: providedHash },
    });

    if (
      !user ||
      !user.refreshTokenExpiresAt ||
      new Date() > user.refreshTokenExpiresAt
    ) {
      return res.status(401).send({
        message: "Unauthorized! Refresh token is invalid or expired.",
      });
    }

    const roles = await user.getRoles();
    const authorities = roles.map((role) => "ROLE_" + role.name.toUpperCase());

    const newAccessToken = jwt.sign(
      { id: user.id, name: user.username, roles: authorities, type: "access" },
      config.secret,
      { algorithm: "HS256", expiresIn: 900 },
    );

    const newRefreshData = generateRefreshTokenData();

    user.refreshTokenHash = newRefreshData.hash;
    user.refreshTokenExpiresAt = newRefreshData.expiresAt;
    await user.save();

    // Вариант 4: Уведомление об обновлении
    await sendNotification(
      "Обновление токенов (refresh)",
      user.username,
      user.email,
    );

    res.status(200).send({
      accessToken: newAccessToken,
      refreshToken: newRefreshData.rawToken,
    });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};

exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      const providedHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");
      const user = await User.findOne({
        where: { refreshTokenHash: providedHash },
      });
      if (user) {
        user.refreshTokenHash = null;
        user.refreshTokenExpiresAt = null;
        await user.save();
      }
    }
    res
      .status(200)
      .send({ message: "Logged out successfully. Refresh token deactivated." });
  } catch (err) {
    res.status(500).send({ message: err.message });
  }
};
