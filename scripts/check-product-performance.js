/**
 * Diagnostic script for Merchandising / Product Performance
 * Usage: node scripts/check-product-performance.js
 */

require('dotenv').config();
const pool = require('../database');
const productPerformanceService = require('../admin/services/productPerformanceService');

async function main() {
  console.log('=== MERCHANDISING / PRODUCT PERFORMANCE DIAGNOSTIC ===\n');

  try {
    // 1. Executive Summary
    console.log('--- Merchandising Summary ---');
    const summary = await productPerformanceService.getMerchandisingSummary();
    console.log(JSON.stringify(summary, null, 2));

    // 2. Top 5 Best-Selling Products by Revenue
    console.log('\n--- Top 5 Products by Revenue ---');
    const topProducts = await productPerformanceService.getBestSellingProducts({ limit: 5, sortBy: 'revenue' });
    console.table(topProducts);

    // 3. Products with No Completed Sales
    console.log('\n--- Products with No Completed Sales ---');
    const noSalesProducts = await productPerformanceService.getProductsWithNoCompletedSales();
    console.table(noSalesProducts);

    // 4. Cart Interest without Conversion (Zero Sales)
    console.log('\n--- Cart Interest without Conversion (Zero Sales) ---');
    const cartNoConversion = await productPerformanceService.getCartWithoutPurchaseProducts({ limit: 10, zeroSalesOnly: true });
    console.table(cartNoConversion);

    console.log('\nDiagnostic completed successfully.');
  } catch (err) {
    console.error('Error during diagnostic check:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
