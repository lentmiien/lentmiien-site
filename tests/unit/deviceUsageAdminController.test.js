jest.mock('../../utils/logger', () => ({ notice: jest.fn(), error: jest.fn() }));
jest.mock('../../services/deviceUsageService', () => ({ updateDeviceUsageSettings: jest.fn() }));
const logger = require('../../utils/logger');
const { updateDeviceUsageSettings } = require('../../services/deviceUsageService');
const { updateSettings } = require('../../controllers/deviceUsageAdminController');

test('attributes a device settings change in storage and omits the account from the notice', async () => {
  const settings = { rollingLimitMinutes: 60, rollingWindowMinutes: 120, learningRequiredMinutes: 10,
    learningFreeMinutes: 15, homeworkGateEnabled: true, maxVolume: 50 };
  const name = 'private-admin-name';
  updateDeviceUsageSettings.mockResolvedValue({ ...settings, updatedBy: name });
  const res = { redirect: jest.fn() };
  await updateSettings({ body: settings, user: { name } }, res);
  expect(updateDeviceUsageSettings).toHaveBeenCalledWith(settings, { updatedBy: name });
  expect(logger.notice).toHaveBeenCalledWith('Device usage settings updated by admin', {
    category: 'device-usage', metadata: settings,
  });
  expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('status=success'));
});
