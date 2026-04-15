const express = require('express');
const router = express.Router();
const { register, login, getMe, getAllUsers } = require('../../controllers/authController');
const protect = require('../../middleware/auth');
const authorize = require('../../middleware/roleCheck');
const { registerValidation, loginValidation, handleValidationErrors } = require('../../middleware/validate');

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       required:
 *         - name
 *         - email
 *         - password
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *           enum: [user, admin]
 *         createdAt:
 *           type: string
 *           format: date-time
 *       example:
 *         name: Siddharth
 *         email: sid@example.com
 *         password: mypassword123
 *         role: user
 */

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication and user management
 */

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     summary: Register a new user account
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [user, admin]
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error or email already taken
 */
router.post('/register', registerValidation, handleValidationErrors, register);

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Login and get JWT token
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Returns JWT token and user info
 *       401:
 *         description: Wrong email or password
 */
router.post('/login', loginValidation, handleValidationErrors, login);

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Get my profile
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user data
 *       401:
 *         description: Not logged in
 */
router.get('/me', protect, getMe);

/**
 * @swagger
 * /api/v1/auth/users:
 *   get:
 *     summary: List all users (admin only)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Array of all users
 *       403:
 *         description: Not an admin
 */
router.get('/users', protect, authorize('admin'), getAllUsers);

module.exports = router;
