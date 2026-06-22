const jwt = require('jsonwebtoken');
require('dotenv').config();
const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET, { expiresIn: '30d' });
console.log(token);
