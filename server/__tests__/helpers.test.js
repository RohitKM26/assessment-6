const helpers = require('../providers/helper');

describe('helpers.isKeyMissing', () => {
  it('returns false when every required key is present and truthy', () => {
    expect(
      helpers.isKeyMissing({ a: 1, b: 'x', c: true }, ['a', 'b', 'c'])
    ).toBe(false);
  });

  it('returns the first missing key', () => {
    expect(helpers.isKeyMissing({ a: 1 }, ['a', 'b'])).toBe('b');
  });

  it('treats empty string / 0 / null as missing (truthy-check)', () => {
    expect(helpers.isKeyMissing({ a: '' }, ['a'])).toBe('a');
    expect(helpers.isKeyMissing({ a: 0 }, ['a'])).toBe('a');
    expect(helpers.isKeyMissing({ a: null }, ['a'])).toBe('a');
  });

  it('returns false for an empty requiredArray', () => {
    expect(helpers.isKeyMissing({}, [])).toBe(false);
  });
});

describe('helpers.slugGenerator', () => {
  // The function loads a model dynamically by table name. Stub `require` cache.
  beforeEach(() => {
    jest.resetModules();
  });

  it('returns a kebab-cased lowercase slug', async () => {
    jest.doMock('../models/property', () => ({
      findOne: () => ({ select: () => Promise.resolve(null) }),
    }));
    const { slugGenerator } = require('../providers/helper');
    const slug = await slugGenerator('Luxury Downtown Apartment', 'title', 'property');
    expect(slug).toBe('luxury-downtown-apartment');
  });

  it('strips disallowed punctuation', async () => {
    jest.doMock('../models/property', () => ({
      findOne: () => ({ select: () => Promise.resolve(null) }),
    }));
    const { slugGenerator } = require('../providers/helper');
    const slug = await slugGenerator('Hello, "World"! $100', 'title', 'property');
    expect(slug).toBe('hello-world-100');
  });

  it('appends an incrementer when the slug is taken', async () => {
    const findOne = jest
      .fn()
      .mockImplementationOnce(() => ({
        select: () => Promise.resolve({ slug: 'foo' }),
      }))
      .mockImplementationOnce(() => ({
        select: () => Promise.resolve(null),
      }));
    jest.doMock('../models/property', () => ({ findOne }));
    const { slugGenerator } = require('../providers/helper');
    const slug = await slugGenerator('Foo', 'title', 'property');
    expect(slug).toBe('foo-1');
  });

  it('falls back to a default title when none is provided', async () => {
    jest.doMock('../models/property', () => ({
      findOne: () => ({ select: () => Promise.resolve(null) }),
    }));
    const { slugGenerator } = require('../providers/helper');
    const slug = await slugGenerator('', 'title', 'property');
    expect(slug).toBe('property-listing');
  });
});
