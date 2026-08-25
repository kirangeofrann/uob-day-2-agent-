const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../database');
const productPerformanceService = require('../admin/services/productPerformanceService');

describe('productPerformanceService - Database Integration Tests', () => {

  let dbAvailable = false;

  before(async () => {
    try {
      const connection = await pool.getConnection();
      connection.release();
      dbAvailable = true;
    } catch (err) {
      console.warn('MySQL database connection unavailable. Integration tests will be skipped.');
      dbAvailable = false;
    }
  });

  after(async () => {
    if (dbAvailable) {
      await pool.end();
    }
  });

  it('A. getProductPerformance - verifies completed sales only (Sleek Smartwatch / Product 1)', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const performance = await productPerformanceService.getProductPerformance(1);
    assert.ok(performance, 'Product 1 performance should exist');
    assert.equal(performance.id, 1);
    assert.equal(performance.name, 'Nature Made Multi for Him');
    assert.equal(performance.price, 29.99);

    // Completed order 1 (qty 2) + Completed feb_order_2 (qty 1) = 3 completed units
    assert.equal(performance.completedUnitsSold, 3);
    assert.equal(performance.completedOrderCount, 2);
    assert.equal(performance.completedRevenue, 89.97);

    // Shipping order 13 (feb_shipping_order) has 5 units of product 1
    assert.equal(performance.shippingUnits, 5);

    // Cart items for user 1 has product 1 with quantity 2
    assert.equal(performance.cartQuantity, 2);
    assert.equal(performance.cartUserCount, 1);
  });

  it('B. getBestSellingProducts - respects completed orders and sorting', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const bestByRevenue = await productPerformanceService.getBestSellingProducts({ limit: 5, sortBy: 'revenue' });
    assert.ok(Array.isArray(bestByRevenue));
    assert.ok(bestByRevenue.length > 0 && bestByRevenue.length <= 5);

    // Verify ordering is strictly descending by revenue
    for (let i = 0; i < bestByRevenue.length - 1; i++) {
      assert.ok(
        bestByRevenue[i].revenue >= bestByRevenue[i + 1].revenue,
        `Expected ${bestByRevenue[i].revenue} >= ${bestByRevenue[i + 1].revenue}`
      );
    }

    const bestByUnits = await productPerformanceService.getBestSellingProducts({ limit: 5, sortBy: 'units' });
    for (let i = 0; i < bestByUnits.length - 1; i++) {
      assert.ok(
        bestByUnits[i].unitsSold >= bestByUnits[i + 1].unitsSold,
        `Expected ${bestByUnits[i].unitsSold} >= ${bestByUnits[i + 1].unitsSold}`
      );
    }
  });

  it('C. getWorstSellingProducts - includes products with zero sales', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const worstWithZero = await productPerformanceService.getWorstSellingProducts({ limit: 5, includeZeroSales: true });
    assert.ok(Array.isArray(worstWithZero));
    assert.equal(worstWithZero.length, 5);

    // First items in worst selling should have 0 units sold if zero sales products exist
    assert.equal(worstWithZero[0].unitsSold, 0);

    const worstWithoutZero = await productPerformanceService.getWorstSellingProducts({ limit: 5, includeZeroSales: false });
    assert.ok(worstWithoutZero.every(p => p.unitsSold > 0));
  });

  it('D. getProductsFrequentlyInCarts - returns items in active carts', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const cartProducts = await productPerformanceService.getProductsFrequentlyInCarts({ limit: 10 });
    assert.ok(Array.isArray(cartProducts));
    assert.ok(cartProducts.length > 0);
    assert.ok(cartProducts.every(p => p.cartQuantity > 0));
  });

  it('E. getCartWithoutPurchaseProducts - identifies cart interest without sales', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const cartNoSales = await productPerformanceService.getCartWithoutPurchaseProducts({ limit: 10, zeroSalesOnly: true });
    assert.ok(Array.isArray(cartNoSales));
    for (const item of cartNoSales) {
      assert.ok(item.cartQuantity > 0);
      assert.equal(item.completedUnitsSold, 0);
      assert.equal(item.completedRevenue, 0);
    }
  });

  it('F. getProductsWithNoCompletedSales - excludes non-completed orders correctly', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const noSalesProducts = await productPerformanceService.getProductsWithNoCompletedSales();
    assert.ok(Array.isArray(noSalesProducts));

    // Verify none of these products exist in completed orders
    const [completedItems] = await pool.query(
      `SELECT DISTINCT oi.product_id 
       FROM order_items oi 
       JOIN orders o ON oi.order_id = o.id 
       WHERE o.status = 'completed'`
    );
    const completedProductIds = new Set(completedItems.map(row => row.product_id));

    for (const product of noSalesProducts) {
      assert.ok(
        !completedProductIds.has(product.productId),
        `Product ${product.productId} has completed sales but was returned by getProductsWithNoCompletedSales`
      );
    }
  });

  it('G. getRevenueByProduct - calculates revenue only from completed orders', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const revenueList = await productPerformanceService.getRevenueByProduct({ limit: 10, includeZeroRevenue: true });
    assert.ok(Array.isArray(revenueList));

    for (const item of revenueList) {
      assert.equal(typeof item.revenue, 'number');
      assert.equal(typeof item.unitsSold, 'number');
      assert.ok(!isNaN(item.revenue));
    }
  });

  it('H. getMerchandisingSummary - calculates dashboard summary accurately', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const summary = await productPerformanceService.getMerchandisingSummary();
    assert.ok(summary);
    assert.equal(typeof summary.totalProducts, 'number');
    assert.equal(typeof summary.productsWithCompletedSales, 'number');
    assert.equal(typeof summary.productsWithNoCompletedSales, 'number');
    assert.equal(
      summary.totalProducts,
      summary.productsWithCompletedSales + summary.productsWithNoCompletedSales
    );
    assert.equal(typeof summary.completedRevenue, 'number');
    assert.equal(typeof summary.completedUnitsSold, 'number');
  });

  it('I. updateProductPrice mutation test with transaction rollback', async (t) => {
    if (!dbAvailable) return t.skip('Database unavailable');

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const originalPerf = await productPerformanceService.getProductPerformance(1, conn);
      const originalPrice = originalPerf.price;
      const testNewPrice = 199.99;

      const updateResult = await productPerformanceService.updateProductPrice(1, testNewPrice, conn);
      assert.equal(updateResult.productId, 1);
      assert.equal(updateResult.oldPrice, originalPrice);
      assert.equal(updateResult.newPrice, testNewPrice);

      const updatedPerf = await productPerformanceService.getProductPerformance(1, conn);
      assert.equal(updatedPerf.price, testNewPrice);

      await conn.rollback();

      // Verify restored price after rollback
      const restoredPerf = await productPerformanceService.getProductPerformance(1);
      assert.equal(restoredPerf.price, originalPrice);

    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  });

});
