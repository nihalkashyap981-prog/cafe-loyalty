module.exports = {
  port: Number(process.env.PORT || 3000),
  sessionSecret: process.env.SESSION_SECRET || "local-development-secret-change-this",
  deliveryFee: 30,
  taxRate: 0.05
};
