const request = require('supertest');
const express = require('express');
const authRoutes = require('../routes/authRoutes');

jest.mock('../models/User');
jest.mock('../models/Patient');
jest.mock('../models/Doctor');
jest.mock('../models/SecurityLog');
jest.mock('../utils/seedNewUser', () => jest.fn().mockResolvedValue(true));
jest.mock('../services/emailService', () => ({
  sendOTP: jest.fn().mockResolvedValue(true),
  sendWelcomeEmail: jest.fn().mockResolvedValue(true)
}));

const app = express();
app.use(express.json());
app.use('/api/v1/auth', authRoutes);
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

describe('Authentication API (Mocked DB)', () => {
  process.env.JWT_SECRET = 'test-secret';
  const testUser = {
    email: 'test@medivoice.ai',
    password: 'Password123!',
    firstName: 'Test',
    lastName: 'User',
    role: 'patient',
    city: 'Test City'
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('POST /api/v1/auth/signup should create a new user', async () => {
    require('../models/User').findOne.mockResolvedValue(null);
    require('../models/Patient').create.mockResolvedValue({});
    require('../models/Doctor').create.mockResolvedValue({});
    require('../models/SecurityLog').create.mockResolvedValue({});
    require('../models/User').create.mockResolvedValue({
      ...testUser,
      _id: '507f1f77bcf86cd799439011'
    });

    const res = await request(app)
      .post('/api/v1/auth/signup')
      .send(testUser);

    expect(res.statusCode).toEqual(201);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Registration successful! You can now login.');
  });

  it('POST /api/v1/auth/login should return tokens', async () => {
    require('../models/SecurityLog').create.mockResolvedValue({});
    require('../models/User').findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        ...testUser,
        _id: '507f1f77bcf86cd799439011',
        isEmailVerified: true,
        comparePassword: jest.fn().mockResolvedValue(true),
        save: jest.fn().mockResolvedValue(true)
      })
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: testUser.email,
        password: testUser.password
      });

    expect(res.statusCode).toEqual(200);
    expect(res.body.data).toHaveProperty('token');
  });

  it('POST /api/v1/auth/login should fail if user not found', async () => {
    require('../models/User').findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(null)
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'wrong@user.com',
        password: 'any'
      });

    expect(res.statusCode).toEqual(401);
  });
});
