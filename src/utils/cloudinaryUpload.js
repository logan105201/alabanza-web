export const uploadToCloudinary = async ({ file, idToken, uploadInfo }) => {
  const signatureResponse = await fetch('/api/cloudinary-signature', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(uploadInfo)
  });

  if (!signatureResponse.ok) {
    const errorPayload = await signatureResponse.json().catch(() => ({}));
    throw new Error(errorPayload.error || 'No se pudo preparar la subida a Cloudinary.');
  }

  const { apiKey, cloudName, folder, resourceType, signature, timestamp } = await signatureResponse.json();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', apiKey);
  formData.append('folder', folder);
  formData.append('signature', signature);
  formData.append('timestamp', timestamp);

  const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, {
    method: 'POST',
    body: formData
  });

  const uploadPayload = await uploadResponse.json().catch(() => ({}));
  if (!uploadResponse.ok) {
    throw new Error(uploadPayload.error?.message || 'No se pudo subir el archivo a Cloudinary.');
  }

  return uploadPayload.secure_url;
};
