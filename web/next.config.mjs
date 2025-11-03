/** @type {import('next').NextConfig} */
const nextConfig = {
    async rewrites() {
        return [
            // Proxy backend endpoints so cookies live on the Next.js origin
            { source: '/api/:path*', destination: 'http://localhost:3000/api/:path*' },
            { source: '/login', destination: 'http://localhost:3000/login' },
            { source: '/logout', destination: 'http://localhost:3000/logout' },
            { source: '/oauth/callback', destination: 'http://localhost:3000/oauth/callback' }
        ];
    }
};

export default nextConfig;
