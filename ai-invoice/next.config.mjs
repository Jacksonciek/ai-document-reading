/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static demo: `next build` writes a plain static site to `out/`.
  output: "export",
  // Each route becomes `<route>/index.html`, which static hosts serve directly.
  trailingSlash: true,
  // next/image optimisation needs a server; serve images as-is.
  images: { unoptimized: true },
};

export default nextConfig;
