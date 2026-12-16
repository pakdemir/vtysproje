export default {
  server: {
    host: 'localhost',
    port: 5273,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.jsx'],
  },
};
