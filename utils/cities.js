// CHANGE: nayi file — chat room wale shehar
const CITIES = ['Indore','Bhopal','Jabalpur','Gwalior','Ujjain','Sagar','Dewas','Satna','Ratlam','Rewa','Katni','Chhindwara','Delhi','Mumbai','Bengaluru','Hyderabad','Ahmedabad','Chennai','Kolkata','Pune','Jaipur','Surat','Lucknow','Kanpur','Nagpur','Patna','Vadodara','Chandigarh','Raipur','Other'];
const match = (text) => { const first = String(text || '').split(',')[0].trim().toLowerCase(); return CITIES.find(c => c.toLowerCase() === first) || ''; };
module.exports = { CITIES, match };
