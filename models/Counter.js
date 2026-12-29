const mongoose = require('mongoose'); // CHANGE: PWS ID ke number
module.exports = mongoose.model('Counter', new mongoose.Schema({ _id: String, n: { type: Number, default: 0 } }));
