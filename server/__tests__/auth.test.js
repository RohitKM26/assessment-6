const request = require('supertest');

// Mock the Mongoose users model so the controller never hits a real DB.
jest.mock('../models/users', () => {
  const findOneMock = jest.fn();
  return {
    __esModule: false,
    findOne: findOneMock,
  };
});

// bcrypt.compare and jwt.sign are real — bcryptjs is sync-capable and pure.
const userM = require('../models/users');
const app = require('../app');

describe('POST /api/auth/user/login', () => {
  beforeEach(() => {
    userM.findOne.mockReset();
  });

  it('returns 400 when credentials are missing', async () => {
    const res = await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: '', password: '' });

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({ message: 'Provide all Credentials' })
    );
    expect(userM.findOne).not.toHaveBeenCalled();
  });

  it('returns 401 when the user does not exist', async () => {
    // The controller uses chainable findOne().where().exec(cb).
    userM.findOne.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      exec: (cb) => cb(null, null),
    });

    const res = await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: 'nobody@example.com', password: 'pw' });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Invalid Credentials/);
  });

  it('returns 401 when the password does not match', async () => {
    const bcrypt = require('bcryptjs');
    const hashed = bcrypt.hashSync('correct-password', 4);

    userM.findOne.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      exec: (cb) =>
        cb(null, {
          _id: 'abc',
          fname: 'Test',
          lname: 'User',
          email: 'test@example.com',
          isAdmin: false,
          password: hashed,
        }),
    });

    const res = await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: 'test@example.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Invalid Credentials/);
  });

  it('returns 200 and a verifiable JWT when credentials are valid', async () => {
    const bcrypt = require('bcryptjs');
    const jwt = require('jsonwebtoken');
    const { secretKey } = require('../config/config');
    const password = 'correct-password';
    const hashed = bcrypt.hashSync(password, 4);

    userM.findOne.mockReturnValue({
      where: jest.fn().mockReturnThis(),
      exec: (cb) =>
        cb(null, {
          _id: 'abc',
          fname: 'Test',
          lname: 'User',
          email: 'test@example.com',
          isAdmin: false,
          password: hashed,
        }),
    });

    const res = await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: 'test@example.com', password });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Login Successful');

    // Token must be a real, signed JWT we can verify.
    const decoded = jwt.verify(res.body.token, secretKey);
    expect(decoded.user).toEqual(
      expect.objectContaining({
        _id: 'abc',
        fname: 'Test',
        lname: 'User',
        email: 'test@example.com',
        isAdmin: false,
      })
    );

    // Critical: the password hash must NOT leak into the JWT payload.
    const serialized = JSON.stringify(decoded);
    expect(serialized).not.toContain(hashed);
    expect(serialized).not.toContain('password');
  });

  it('selects email vs phoneNo based on input', async () => {
    const whereSpy = jest.fn().mockReturnThis();
    userM.findOne.mockReturnValue({
      where: whereSpy,
      exec: (cb) => cb(null, null),
    });

    await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: 'name@example.com', password: 'pw' });
    expect(whereSpy).toHaveBeenCalledWith('email', 'name@example.com');

    whereSpy.mockClear();
    userM.findOne.mockReturnValue({
      where: whereSpy,
      exec: (cb) => cb(null, null),
    });

    await request(app)
      .post('/api/auth/user/login')
      .send({ emailPhone: '5551234567', password: 'pw' });
    expect(whereSpy).toHaveBeenCalledWith('phoneNo', '5551234567');
  });
});
