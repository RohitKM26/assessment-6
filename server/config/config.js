module.exports = {
    secretKey: process.env.JWT_SECRET || 'change-me-in-production',
    localDB: 'mongodb://localhost/realestatedb'
}
