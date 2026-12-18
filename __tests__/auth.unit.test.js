const bcrypt = require("bcryptjs");

describe("Unit Tests: Password Hashing", () => {
  it("should hash a password and compare it successfully", async () => {
    const password = "secret123";

    // Хешируем
    const hashedPassword = await bcrypt.hash(password, 8);

    // Проверяем, что хеш не равен оригинальному паролю
    expect(hashedPassword).not.toBe(password);

    // Проверяем, что bcrypt корректно сравнивает пароли
    const isMatch = await bcrypt.compare(password, hashedPassword);
    expect(isMatch).toBe(false);
  });

  it("should fail to compare with wrong password", async () => {
    const password = "secret123";
    const hashedPassword = await bcrypt.hash(password, 8);

    const isMatch = await bcrypt.compare("wrongpassword", hashedPassword);
    expect(isMatch).toBe(false);
  });
});
