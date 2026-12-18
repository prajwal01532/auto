import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

cloudinary.config(env.cloudinary);

export function uploadBuffer(buffer, { folder, resourceType = 'auto' } = {}) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `sahayog-auto/${folder}`, resource_type: resourceType },
      (err, result) => (err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id }))
    );
    stream.end(buffer);
  });
}

export default cloudinary;
