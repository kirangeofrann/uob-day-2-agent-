/**
 * admin/routes/performance/product.js
 * 
 * Admin Product Performance & Merchandising API routes.
 */

const express = require('express');
const router = express.Router();
const productPerformanceService = require('../../services/productPerformanceService');

// GET /admin/products/summary
router.get('/summary', async (req, res) => {
  try {
    const summary = await productPerformanceService.getMerchandisingSummary();
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve merchandising summary' });
  }
});

// GET /admin/products/best-selling
router.get('/best-selling', async (req, res) => {
  try {
    const { limit, sortBy } = req.query;
    const result = await productPerformanceService.getBestSellingProducts({ limit, sortBy });
    res.json(result);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve best-selling products' });
  }
});

// GET /admin/products/worst-selling
router.get('/worst-selling', async (req, res) => {
  try {
    const limit = req.query.limit;
    const includeZeroSales = req.query.includeZeroSales === undefined ? true : req.query.includeZeroSales !== 'false';
    const result = await productPerformanceService.getWorstSellingProducts({ limit, includeZeroSales });
    res.json(result);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve worst-selling products' });
  }
});

// GET /admin/products/in-carts
router.get('/in-carts', async (req, res) => {
  try {
    const limit = req.query.limit;
    const result = await productPerformanceService.getProductsFrequentlyInCarts({ limit });
    res.json(result);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve products frequently in carts' });
  }
});

// GET /admin/products/cart-no-conversion
router.get('/cart-no-conversion', async (req, res) => {
  try {
    const limit = req.query.limit;
    const zeroSalesOnly = req.query.zeroSalesOnly === 'true';
    const result = await productPerformanceService.getCartWithoutPurchaseProducts({ limit, zeroSalesOnly });
    res.json(result);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve cart products without conversion' });
  }
});

// GET /admin/products/no-sales
router.get('/no-sales', async (req, res) => {
  try {
    const result = await productPerformanceService.getProductsWithNoCompletedSales();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve products with no completed sales' });
  }
});

// GET /admin/products/revenue
router.get('/revenue', async (req, res) => {
  try {
    const limit = req.query.limit;
    const includeZeroRevenue = req.query.includeZeroRevenue === undefined ? true : req.query.includeZeroRevenue !== 'false';
    const result = await productPerformanceService.getRevenueByProduct({ limit, includeZeroRevenue });
    res.json(result);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve revenue by product' });
  }
});

// GET /admin/products/performance/:id
router.get('/performance/:id', async (req, res) => {
  try {
    const product = await productPerformanceService.getProductPerformance(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (err) {
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to retrieve product performance' });
  }
});

// PATCH /admin/products/:id/price
router.patch('/:id/price', express.json(), async (req, res) => {
  try {
    const price = req.body ? req.body.price : undefined;
    const result = await productPerformanceService.updateProductPrice(req.params.id, price);
    res.json(result);
  } catch (err) {
    if (err.statusCode === 404 || err.message === 'Product not found') {
      return res.status(404).json({ error: 'Product not found' });
    }
    if (err.message.includes('Invalid')) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to update product price' });
  }
});

module.exports = router;
