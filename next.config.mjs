/** @type {import('next').NextConfig} */
const nextConfig = {
  // Stop `next dev` from writing an AGENTS.md file to the project root.
  agentRules: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
