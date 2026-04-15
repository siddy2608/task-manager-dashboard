const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Task Manager API',
      version: '1.0.0',
      description: 'REST API with JWT authentication, role-based access control, and task management CRUD operations.',
      contact: {
        name: 'Siddharth',
      },
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Local dev server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./routes/v1/*.js'], // scan route files for swagger comments
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
