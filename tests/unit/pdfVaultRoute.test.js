const express = require('express');
jest.mock('../../services/pdfHandoff', () => ({ ...jest.requireActual('../../services/pdfHandoff'), readSelectedPages: jest.fn() }));
const { createRouter } = require('../../routes/documentVault');
const { readSelectedPages } = require('../../services/pdfHandoff');

test('vault PDF intake enforces access, CSRF and field limits before passing the selection to the vault queue', async () => {
  const user = { _id: 'a'.repeat(24), name: 'clerk', type_user: 'user' };
  const repository = { upload: jest.fn() };
  const csrfToken = 'x'.repeat(43);
  const app = express();
  app.use((req, res, next) => {
    req.user = { ...user, type_user: req.get('x-role') };
    req.isAuthenticated = () => !!req.user.type_user;
    req.session = { csrfToken };
    res.render = () => res.end();
    next();
  });
  app.use('/document-vault', createRouter({ repository, roleModel: { findOne: async () => null } }));
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const url = 'http://127.0.0.1:' + server.address().port + '/document-vault/upload/from-pdf';
    const ownerId = 'b'.repeat(24);
    const viewerIds = 'c'.repeat(24);
    const body = { jobId: 'fixture', pages: '3', uploadKey: 'test-key', ownerId, viewerIds, _csrf: csrfToken };
    const post = (role, overrides = {}) => fetch(url, {
      method: 'POST', headers: { 'x-role': role, accept: 'application/json' }, body: new URLSearchParams({ ...body, ...overrides }),
    });
    expect((await post('')).status).toBe(401);
    expect((await post('custom')).status).toBe(403);
    expect((await post('user', { _csrf: '' })).status).toBe(403);
    expect((await post('user', { uploaderId: ownerId })).status).toBe(422);
    expect(readSelectedPages).not.toHaveBeenCalled();
    const files = [{ buffer: Buffer.from('scan bytes') }];
    readSelectedPages.mockResolvedValue(files);
    const response = await post('user');
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ location: '/document-vault/queue?notice=uploaded', nextUploadKey: expect.any(String) });
    expect(readSelectedPages).toHaveBeenCalledWith(expect.objectContaining({ jobId: 'fixture', pages: '3' }), 'clerk',
      { maxPages: 12, maxFile: 8 * 1024 * 1024, maxBatch: 32 * 1024 * 1024 });
    expect(repository.upload).toHaveBeenCalledWith(user._id, ownerId, [viewerIds], files, body.uploadKey);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
