/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // les Server Actions reçoivent des contenus de chanson potentiellement longs
    serverActions: { bodySizeLimit: '1mb' }
  }
};

export default nextConfig;
