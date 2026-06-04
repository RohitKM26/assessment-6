const request = require('supertest');

const app = require('../app');

describe('Server health', () => {
  it('GET / responds with 200 and "Success"', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toBe('Success');
  });

  it('returns 404 JSON for an unknown route', async () => {
    const res = await request(app).get('/does-not-exist-' + Date.now());
    expect(res.status).toBe(404);
    expect(res.body).toEqual(expect.objectContaining({ message: 'Route Not Found' }));
  });

  it('sets CORS headers on preflight', async () => {
    const res = await request(app)
      .options('/api/auth/user/login')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST');
    expect([200, 204]).toContain(res.status);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });
});
