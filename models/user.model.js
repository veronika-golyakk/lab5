module.exports = (sequelize, Sequelize) => {
  const User = sequelize.define("users", {
    username: {
      type: Sequelize.STRING,
      allowNull: false,
    },
    email: {
      type: Sequelize.STRING,
      allowNull: false,
    },
    password: {
      type: Sequelize.STRING,
      allowNull: false,
    },
    refreshTokenHash: {
      type: Sequelize.STRING,
      allowNull: true,
    },
    refreshTokenExpiresAt: {
      type: Sequelize.DATE,
      allowNull: true,
    },
  });
  return User;
};
