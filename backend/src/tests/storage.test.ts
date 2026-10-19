import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getStorage, setStorageForTests } from '../utils/storage';

process.env.NODE_ENV = 'test';

describe('Storage unit tests', () => {
  it('initializes memory storage under test environment', () => {
    setStorageForTests(undefined);
    const storage = getStorage();
    assert.ok(storage, 'Storage should be initialized');
    assert.equal(storage.driver, 'memory');
  });

  it('can put, get, and delete in storage', async () => {
    const storage = getStorage()!;
    const key = 'verification/2026/10/test-item.jpg';
    const buffer = Buffer.from('hello-storage-world');

    await storage.put(key, buffer, 'image/jpeg');

    const retrieved = await storage.get(key);
    assert.ok(retrieved);
    assert.equal(retrieved.toString(), 'hello-storage-world');

    await storage.delete(key);
    const afterDelete = await storage.get(key);
    assert.equal(afterDelete, null);
  });

  it('rejects unsafe keys', async () => {
    const storage = getStorage()!;
    await assert.rejects(
      async () => {
        await storage.put('../unsafe/path.jpg', Buffer.from('test'), 'image/jpeg');
      },
      /Unsafe storage key/
    );
  });

  it('resolves cloudinary driver when credentials are provided in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevName = process.env.CLOUDINARY_CLOUD_NAME;
    const prevKey = process.env.CLOUDINARY_API_KEY;
    const prevSec = process.env.CLOUDINARY_API_SECRET;

    try {
      process.env.NODE_ENV = 'production';
      process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
      process.env.CLOUDINARY_API_KEY = 'test-key';
      process.env.CLOUDINARY_API_SECRET = 'test-secret';
      setStorageForTests(undefined);

      const storage = getStorage();
      assert.ok(storage);
      assert.equal(storage.driver, 'cloudinary');
    } finally {
      process.env.NODE_ENV = prevEnv;
      process.env.CLOUDINARY_CLOUD_NAME = prevName;
      process.env.CLOUDINARY_API_KEY = prevKey;
      process.env.CLOUDINARY_API_SECRET = prevSec;
      setStorageForTests(undefined);
    }
  });
});
