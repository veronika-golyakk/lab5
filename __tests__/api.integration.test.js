process.env.JWT_SECRET = "test-secret-key-for-jwt";
process.env.EMAIL_USER = "test@example.com";
process.env.EMAIL_PASS = "test-password";
process.env.EMAIL_HOST = "smtp.ethereal.email";
process.env.EMAIL_PORT = "587";

const request = require("supertest");
const express = require("express");
const db = require("../models");
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
require("../routes/auth.routes")(app);
require("../routes/user.routes")(app);

beforeAll(async () => {
  // Синхронизируем БД перед тестами (force: true, чтобы тесты были чистыми)
  await db.sequelize.sync({ force: true });
});

afterAll(async () => {
  // Закрываем соединение с БД после тестов
  await db.sequelize.close();
});

describe("Integration Tests: API Endpoints", () => {
  // Тест публичного эндпоинта
  it("GET /api/test/all should return public content", async () => {
    const res = await request(app).get("/api/test/all");
    expect(res.statusCode).toEqual(200);
    expect(res.text).toContain("Public Content");
  });

  // Тест регистрации пользователя
  it("POST /api/auth/signup should register a new user", async () => {
    const newUser = {
      username: "testuser",
      email: "test@example.com",
      password: "password123",
      roles: ["user"],
    };

    const res = await request(app).post("/api/auth/signup").send(newUser);

    expect(res.statusCode).toEqual(201);
    expect(res.body.message).toBe("User registered successfully!");
  });

  // Тест входа в систему
  it("POST /api/auth/signin should return tokens for valid user", async () => {
    // Сначала регистрируем, чтобы пользователь точно был
    await request(app).post("/api/auth/signup").send({
      username: "testuser2",
      email: "test2@example.com",
      password: "password123",
    });

    const res = await request(app).post("/api/auth/signin").send({
      username: "testuser2",
      password: "password123",
    });

    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty("accessToken");
    expect(res.body).toHaveProperty("refreshToken");
  });
});
