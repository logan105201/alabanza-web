import crypto from 'node:crypto';

const json = (response, statusCode, body) => {
  response.status(statusCode).json(body);
};

const safeSegment = (value = '') => String(value).replace(/[^a-zA-Z0-9_-]/g, '_');

const buildUploadConfig = ({ kind, location, monthId, dateStr }) => {
  const safeLocation = safeSegment(location);
  const safeMonth = safeSegment(monthId);

  if (kind === 'outfit') {
    return {
      folder: `alabanza/outfits/${safeLocation}/${safeMonth}`,
      resourceType: 'image'
    };
  }

  if (kind === 'audio') {
    return {
      folder: `alabanza/audios/${safeLocation}/${safeMonth}/${safeSegment(dateStr)}`,
      resourceType: 'video'
    };
  }

  return null;
};

const verifyFirebaseToken = async (idToken) => {
  const firebaseApiKey = process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  if (!firebaseApiKey) {
    throw new Error('Missing Firebase API key');
  }

  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseApiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken })
  });

  if (!response.ok) return false;

  const payload = await response.json();
  return Array.isArray(payload.users) && payload.users.length > 0;
};

const signCloudinaryParams = (params, apiSecret) => {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${payload}${apiSecret}`)
    .digest('hex');
};

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return json(response, 405, { error: 'Method not allowed' });
  }

  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return json(response, 500, { error: 'Cloudinary environment variables are missing' });
    }

    const token = request.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token || !(await verifyFirebaseToken(token))) {
      return json(response, 401, { error: 'Unauthorized' });
    }

    const uploadConfig = buildUploadConfig(request.body || {});
    if (!uploadConfig) {
      return json(response, 400, { error: 'Invalid upload kind' });
    }

    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = {
      folder: uploadConfig.folder,
      timestamp
    };

    return json(response, 200, {
      apiKey,
      cloudName,
      folder: uploadConfig.folder,
      resourceType: uploadConfig.resourceType,
      signature: signCloudinaryParams(paramsToSign, apiSecret),
      timestamp
    });
  } catch (error) {
    console.error('Cloudinary signature error:', error);
    return json(response, 500, { error: 'Unable to create Cloudinary signature' });
  }
}
