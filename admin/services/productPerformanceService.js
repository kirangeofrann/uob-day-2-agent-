/**
 * admin/services/productPerformanceService.js
 * 
 * Merchandising / Product Performance backend service layer for admin-facing AI tools.
 * Exposes business analytics and functions for merchandising intelligence.
 * 
 * Business Rules & Limitations:
 * 1. "Sales" defined strictly as orders with status = 'completed'.
 * 2. Historical price limitation: `order_items` does not store purchase-time unit prices.
 *    Revenues are calculated using current `products.price`.
 */

const defaultPool = require('../../database');
const performanceData = require('../data/productPerformanceData');

function validateLimit(limit, defaultVal = 10) {
  if (limit === undefined || limit === null) {
    return defaultVal;
  }
  const parsed = Number(limit);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error('Invalid limit: limit must be a positive integer');
  }
  return parsed;
}

async function getProductPerformance(productId, db = defaultPool) {
  const parsedId = Number(productId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new Error('Invalid product ID');
  }

  const product = await performanceData.getProductById(parsedId, db);
  if (!product) {
    return null;
  }

  const unitPrice = Number(product.price);
  const orderRows = await performanceData.getProductOrderAggregates(parsedId, db);

  let completedUnitsSold = 0;
  let completedOrderCount = 0;
  let cancelledUnits = 0;
  let pendingUnits = 0;
  let processingUnits = 0;
  let shippingUnits = 0;

  for (const row of orderRows) {
    const units = Number(row.total_units);
    const count = Number(row.order_count);
    switch (row.status) {
      case 'completed':
        completedUnitsSold = units;
        completedOrderCount = count;
        break;
      case 'cancelled':
        cancelledUnits = units;
        break;
      case 'pending':
        pendingUnits = units;
        break;
      case 'processing':
        processingUnits = units;
        break;
      case 'shipping':
        shippingUnits = units;
        break;
    }
  }

  const completedRevenue = Number((completedUnitsSold * unitPrice).toFixed(2));
  const cartAgg = await performanceData.getProductCartAggregates(parsedId, db);

  const cartQuantity = cartAgg ? Number(cartAgg.cart_quantity) : 0;
  const cartUserCount = cartAgg ? Number(cartAgg.cart_user_count) : 0;

  return {
    id: product.id,
    name: product.name,
    price: unitPrice,

    completedUnitsSold,
    completedOrderCount,
    completedRevenue,

    cartQuantity,
    cartUserCount,

    cancelledUnits,
    pendingUnits,
    processingUnits,
    shippingUnits
  };
}

async function getBestSellingProducts(options = {}, db = defaultPool) {
  const limit = validateLimit(options.limit, 5);
  const sortBy = options.sortBy || 'revenue';

  if (sortBy !== 'revenue' && sortBy !== 'units') {
    throw new Error('Invalid sortBy mode: must be "revenue" or "units"');
  }

  const orderClause = sortBy === 'units'
    ? 'unitsSold DESC, revenue DESC, p.id ASC'
    : 'revenue DESC, unitsSold DESC, p.id ASC';

  const rows = await performanceData.getBestSellingProductsData(limit, orderClause, db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    price: Number(row.price),
    unitsSold: Number(row.unitsSold),
    completedOrderCount: Number(row.completedOrderCount),
    revenue: Number(Number(row.revenue).toFixed(2))
  }));
}

async function getWorstSellingProducts(options = {}, db = defaultPool) {
  const limit = validateLimit(options.limit, 5);
  const includeZeroSales = options.includeZeroSales !== false;
  const havingClause = includeZeroSales ? '' : 'HAVING COALESCE(SUM(oi.quantity), 0) > 0';

  const rows = await performanceData.getWorstSellingProductsData(limit, havingClause, db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    price: Number(row.price),
    unitsSold: Number(row.unitsSold),
    completedOrderCount: Number(row.completedOrderCount),
    revenue: Number(Number(row.revenue).toFixed(2))
  }));
}

async function getProductsFrequentlyInCarts(options = {}, db = defaultPool) {
  const limit = validateLimit(options.limit, 10);
  const rows = await performanceData.getProductsFrequentlyInCartsData(limit, db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    cartQuantity: Number(row.cartQuantity),
    cartUserCount: Number(row.cartUserCount)
  }));
}

async function getCartWithoutPurchaseProducts(options = {}, db = defaultPool) {
  const limit = validateLimit(options.limit, 10);
  const zeroSalesOnly = Boolean(options.zeroSalesOnly);

  const rows = await performanceData.getCartWithoutPurchaseProductsData(limit, zeroSalesOnly, db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    cartQuantity: Number(row.cartQuantity),
    cartUserCount: Number(row.cartUserCount),
    completedUnitsSold: Number(row.completedUnitsSold),
    completedRevenue: Number(Number(row.completedRevenue).toFixed(2))
  }));
}

async function getProductsWithNoCompletedSales(db = defaultPool) {
  const rows = await performanceData.getProductsWithNoCompletedSalesData(db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    price: Number(row.price)
  }));
}

async function getRevenueByProduct(options = {}, db = defaultPool) {
  const limit = validateLimit(options.limit, 20);
  const includeZeroRevenue = options.includeZeroRevenue !== false;
  const havingClause = includeZeroRevenue ? '' : 'HAVING COALESCE(SUM(oi.quantity), 0) > 0';

  const rows = await performanceData.getRevenueByProductData(limit, havingClause, db);

  return rows.map(row => ({
    productId: Number(row.productId),
    name: row.name,
    unitsSold: Number(row.unitsSold),
    completedOrderCount: Number(row.completedOrderCount),
    revenue: Number(Number(row.revenue).toFixed(2))
  }));
}

async function updateProductPrice(productId, newPrice, db = defaultPool) {
  const parsedId = Number(productId);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new Error('Invalid product ID');
  }

  if (
    newPrice === null ||
    newPrice === undefined ||
    typeof newPrice === 'boolean' ||
    typeof newPrice === 'object'
  ) {
    throw new Error('Invalid price: must be a positive number');
  }

  const numPrice = Number(newPrice);
  if (!Number.isFinite(numPrice) || numPrice <= 0) {
    throw new Error('Invalid price: must be a positive number greater than 0');
  }

  const roundedPrice = Number(numPrice.toFixed(2));

  const existing = await performanceData.getProductById(parsedId, db);
  if (!existing) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }

  const oldPrice = Number(existing.price);
  await performanceData.updateProductPriceData(parsedId, roundedPrice, db);

  return {
    productId: parsedId,
    oldPrice: Number(oldPrice.toFixed(2)),
    newPrice: roundedPrice
  };
}

async function getMerchandisingSummary(db = defaultPool) {
  const data = await performanceData.getSummaryData(db);
  const topProducts = await getBestSellingProducts({ limit: 1, sortBy: 'revenue' }, db);

  const topProductByRevenue = topProducts.length > 0
    ? {
        productId: topProducts[0].productId,
        name: topProducts[0].name,
        revenue: topProducts[0].revenue
      }
    : null;

  const total = Number(data.totalProducts);
  const withSales = Number(data.productsWithCompletedSales);
  const noSales = total - withSales;

  return {
    totalProducts: total,
    productsWithCompletedSales: withSales,
    productsWithNoCompletedSales: noSales < 0 ? 0 : noSales,
    productsCurrentlyInCarts: Number(data.productsCurrentlyInCarts),
    completedRevenue: Number(Number(data.salesAgg.completedRevenue).toFixed(2)),
    completedUnitsSold: Number(data.salesAgg.completedUnitsSold),
    topProductByRevenue
  };
}

module.exports = {
  getProductPerformance,
  getBestSellingProducts,
  getWorstSellingProducts,
  getProductsFrequentlyInCarts,
  getCartWithoutPurchaseProducts,
  getProductsWithNoCompletedSales,
  getRevenueByProduct,
  updateProductPrice,
  getMerchandisingSummary
};
