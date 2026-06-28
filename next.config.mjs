/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Allow large multimodal payloads (base64 images/PDFs) through server actions/route handlers.
    serverComponentsExternalPackages: ["openai"],
  },
};

export default nextConfig;
