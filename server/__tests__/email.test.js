const request = require('supertest');

jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn().mockResolvedValue([{ statusCode: 202 }, {}]),
}));

const sgMail = require('@sendgrid/mail');
const app = require('../app');

const VALID_PAYLOAD = {
  toEmail: 'to@example.com',
  fromEmail: 'from@example.com',
  name: 'Alice',
  email: 'alice@example.com',
  message: 'Hello there',
};

describe('POST /api/email/github-pages', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    sgMail.send.mockClear();
    sgMail.setApiKey.mockClear();
    process.env = { ...ORIGINAL_ENV };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it('returns 400 when a required key is missing', async () => {
    const res = await request(app)
      .post('/api/email/github-pages')
      .send({ ...VALID_PAYLOAD, name: undefined });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/name is missing/);
    expect(sgMail.send).not.toHaveBeenCalled();
  });

  it('returns 400 when SENDGRID_API_KEY is not configured', async () => {
    delete process.env.SENDGRID_API_KEY;
    delete process.env.SENDGRID_TEMPLATE_ID;

    const res = await request(app)
      .post('/api/email/github-pages')
      .send(VALID_PAYLOAD);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Sendgrid API key not found/);
    expect(sgMail.send).not.toHaveBeenCalled();
  });

  it('returns 400 when SENDGRID_TEMPLATE_ID is not configured', async () => {
    process.env.SENDGRID_API_KEY = 'SG.test';
    delete process.env.SENDGRID_TEMPLATE_ID;

    const res = await request(app)
      .post('/api/email/github-pages')
      .send(VALID_PAYLOAD);

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Sendgrid template not found/);
  });

  it('sends an email with the expected payload when configured', async () => {
    process.env.SENDGRID_API_KEY = 'SG.test';
    process.env.SENDGRID_TEMPLATE_ID = 'd-template-id';

    const res = await request(app)
      .post('/api/email/github-pages')
      .send(VALID_PAYLOAD);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Email sent successfully');
    expect(sgMail.setApiKey).toHaveBeenCalledWith('SG.test');
    expect(sgMail.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: VALID_PAYLOAD.toEmail,
        from: VALID_PAYLOAD.fromEmail,
        template_id: 'd-template-id',
        dynamic_template_data: {
          name: VALID_PAYLOAD.name,
          email: VALID_PAYLOAD.email,
          message: VALID_PAYLOAD.message,
        },
      })
    );
  });
});
