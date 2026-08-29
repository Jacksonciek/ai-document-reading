/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/documents",
        destination: "/pages/documents",
      },
      {
        source: "/sales-invoice",
        destination: "/pages/sales-invoice",
      },
      {
        source: "/payment-receipt",
        destination: "/pages/payment-receipt",
      },
      {
        source: "/purchase-invoice",
        destination: "/pages/purchase-invoice",
      },
      {
        source: "/purchase-order",
        destination: "/pages/purchase-order",
      },
      {
        source: "/sales-transactions",
        destination: "/pages/sales-transactions",
      },
      {
        source: "/purchase-transactions",
        destination: "/pages/purchase-transactions",
      },
      {
        source: "/other-transactions",
        destination: "/pages/other-transactions",
      },
      {
        source: "/bank-statement",
        destination: "/pages/bank-statement",
      },
      {
        source: "/cash-bank-statement",
        destination: "/pages/cash-bank-statement",
      },
      {
        source: "/upload-documents",
        destination: "/pages/upload-documents",
      },
      {
        source: "/synchronize-payment",
        destination: "/pages/synchronize-payment",
      },
      {
        source: "/export-file",
        destination: "/pages/export-file",
      },
      {
        source: "/dashboard",
        destination: "/pages/dashboard",
      },
      {
        source: "/company",
        destination: "/pages/company",
      },
      {
        source: "/create-company",
        destination: "/pages/create-company",
      },
      {
        source: "/list-company",
        destination: "/pages/list-company",
      },
      {
        source: "/transactions",
        destination: "/pages/transactions",
      },
      {
        source: "/logs",
        destination: "/pages/logs",
      },
      {
        source: "/sales-invoice-logs",
        destination: "/pages/sales-invoice-logs",
      },
      {
        source: "/payment-receipt-logs",
        destination: "/pages/payment-receipt-logs",
      },
      {
        source: "/purchase-invoice-logs",
        destination: "/pages/purchase-invoice-logs",
      },
      {
        source: "/purchase-order-logs",
        destination: "/pages/purchase-order-logs",
      },
      {
        source: "/bank-statement-logs",
        destination: "/pages/bank-statement-logs",
      },
      {
        source: "/cash-bank-statement-logs",
        destination: "/pages/cash-bank-statement-logs",
      },
      // Catch-all for potential sub-routes under these paths
      {
        source: "/:path*",
        destination: "/pages/:path*",
        has: [
          {
            type: "header",
            key: "next-router-prefetch",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
