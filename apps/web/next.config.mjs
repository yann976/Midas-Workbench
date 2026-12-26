export default {
  transpilePackages: ["@midas/db", "@midas/shared"],
  devIndicators: false,
  async redirects() {
    return [
      { source: "/", destination: "/ratios/equity-gold", permanent: false },
    ];
  },
};
