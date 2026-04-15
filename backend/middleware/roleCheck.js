// role-based authorization middleware
// pass in allowed roles like: authorize('admin') or authorize('admin', 'user')
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Please log in first',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' does not have permission to access this resource`,
      });
    }

    next();
  };
};

module.exports = authorize;
