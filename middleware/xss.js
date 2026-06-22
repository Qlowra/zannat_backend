// Simple XSS clean middleware (replacement for xss-clean which may not install)
const xssClean = (req, res, next) => {
  if (req.body) {
    req.body = cleanObject(req.body);
  }
  if (req.query) {
    req.query = cleanObject(req.query);
  }
  if (req.params) {
    req.params = cleanObject(req.params);
  }
  next();
};

function cleanObject(obj) {
  if (typeof obj === 'string') {
    return obj.replace(/[<>]/g, '');
  }
  if (typeof obj === 'object' && obj !== null) {
    for (const key in obj) {
      obj[key] = cleanObject(obj[key]);
    }
  }
  return obj;
}

module.exports = xssClean;
