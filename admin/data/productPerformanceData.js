/**
 * admin/data/productPerformanceData.js
 * 
 * Data access layer for product performance & merchandising SQL queries.
 */

const defaultPool = require('../../database');

async function getProductById(productId, db = defaultPool) {
  const [rows] = await db.query(
    'SELECT id, name, CAST(price AS DOUBLE) AS price FROM products WHERE id = ?',
    [productId]
  );
  return rows[0];
}

async function getProductOrderAggregates(productId, db = defaultPool) {
  const [rows] = await db.query(
    `SELECT 
       o.status,
       COALESCE(SUM(oi.quantity), 0) AS total_units,
       COUNT(DISTINCT o.id) AS order_count
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     WHERE oi.product_id = ?
     GROUP BY o.status`,
    [productId]
  );
  return rows;
}

async function getProductCartAggregates(productId, db = defaultPool) {
  const [rows] = await db.query(
    `SELECT 
       COALESCE(SUM(quantity), 0) AS cart_quantity,
       COUNT(DISTINCT user_id) AS cart_user_count
     FROM cart_items
     WHERE product_id = ?`,
    [productId]
  );
  return rows[0];
}

async function getBestSellingProductsData(limit, orderClause, db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      CAST(p.price AS DOUBLE) AS price,
      COALESCE(SUM(oi.quantity), 0) AS unitsSold,
      COUNT(DISTINCT o.id) AS completedOrderCount,
      COALESCE(SUM(oi.quantity * p.price), 0) AS revenue
    FROM products p
    JOIN order_items oi ON p.id = oi.product_id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status = 'completed'
    GROUP BY p.id, p.name, p.price
    ORDER BY ${orderClause}
    LIMIT ?
  `;
  const [rows] = await db.query(sql, [limit]);
  return rows;
}

async function getWorstSellingProductsData(limit, havingClause, db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      CAST(p.price AS DOUBLE) AS price,
      COALESCE(SUM(oi.quantity), 0) AS unitsSold,
      COUNT(DISTINCT o.id) AS completedOrderCount,
      COALESCE(SUM(oi.quantity * p.price), 0) AS revenue
    FROM products p
    LEFT JOIN order_items oi ON p.id = oi.product_id
    LEFT JOIN orders o ON oi.order_id = o.id AND o.status = 'completed'
    GROUP BY p.id, p.name, p.price
    ${havingClause}
    ORDER BY unitsSold ASC, revenue ASC, p.id ASC
    LIMIT ?
  `;
  const [rows] = await db.query(sql, [limit]);
  return rows;
}

async function getProductsFrequentlyInCartsData(limit, db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      COALESCE(SUM(ci.quantity), 0) AS cartQuantity,
      COUNT(DISTINCT ci.user_id) AS cartUserCount
    FROM products p
    JOIN cart_items ci ON p.id = ci.product_id
    GROUP BY p.id, p.name
    HAVING cartQuantity > 0
    ORDER BY cartQuantity DESC, cartUserCount DESC, p.id ASC
    LIMIT ?
  `;
  const [rows] = await db.query(sql, [limit]);
  return rows;
}

async function getCartWithoutPurchaseProductsData(limit, zeroSalesOnly, db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      CAST(p.price AS DOUBLE) AS price,
      ci_agg.cartQuantity,
      ci_agg.cartUserCount,
      COALESCE(oi_agg.completedUnitsSold, 0) AS completedUnitsSold,
      COALESCE(oi_agg.completedUnitsSold * p.price, 0) AS completedRevenue
    FROM products p
    JOIN (
      SELECT product_id, SUM(quantity) AS cartQuantity, COUNT(DISTINCT user_id) AS cartUserCount
      FROM cart_items
      GROUP BY product_id
    ) ci_agg ON p.id = ci_agg.product_id
    LEFT JOIN (
      SELECT oi.product_id, SUM(oi.quantity) AS completedUnitsSold
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'completed'
      GROUP BY oi.product_id
    ) oi_agg ON p.id = oi_agg.product_id
    ${zeroSalesOnly ? "WHERE COALESCE(oi_agg.completedUnitsSold, 0) = 0" : ''}
    ORDER BY completedUnitsSold ASC, ci_agg.cartQuantity DESC, p.id ASC
    LIMIT ?
  `;
  const [rows] = await db.query(sql, [limit]);
  return rows;
}

async function getProductsWithNoCompletedSalesData(db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      CAST(p.price AS DOUBLE) AS price
    FROM products p
    WHERE NOT EXISTS (
      SELECT 1
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE oi.product_id = p.id AND o.status = 'completed'
    )
    ORDER BY p.id ASC
  `;
  const [rows] = await db.query(sql);
  return rows;
}

async function getRevenueByProductData(limit, havingClause, db = defaultPool) {
  const sql = `
    SELECT 
      p.id AS productId,
      p.name,
      COALESCE(SUM(oi.quantity), 0) AS unitsSold,
      COUNT(DISTINCT o.id) AS completedOrderCount,
      COALESCE(SUM(oi.quantity * p.price), 0) AS revenue
    FROM products p
    LEFT JOIN order_items oi ON p.id = oi.product_id
    LEFT JOIN orders o ON oi.order_id = o.id AND o.status = 'completed'
    GROUP BY p.id, p.name, p.price
    ${havingClause}
    ORDER BY revenue DESC, unitsSold DESC, p.id ASC
    LIMIT ?
  `;
  const [rows] = await db.query(sql, [limit]);
  return rows;
}

async function updateProductPriceData(productId, newPrice, db = defaultPool) {
  await db.query('UPDATE products SET price = ? WHERE id = ?', [newPrice, productId]);
}

async function getSummaryData(db = defaultPool) {
  const [[{ totalProducts }]] = await db.query('SELECT COUNT(*) AS totalProducts FROM products');
  const [[{ productsWithCompletedSales }]] = await db.query(
    `SELECT COUNT(DISTINCT oi.product_id) AS productsWithCompletedSales
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     WHERE o.status = 'completed'`
  );
  const [[{ productsCurrentlyInCarts }]] = await db.query(
    'SELECT COUNT(DISTINCT product_id) AS productsCurrentlyInCarts FROM cart_items'
  );
  const [[salesAgg]] = await db.query(
    `SELECT 
       COALESCE(SUM(oi.quantity), 0) AS completedUnitsSold,
       COALESCE(SUM(oi.quantity * p.price), 0) AS completedRevenue
     FROM order_items oi
     JOIN orders o ON oi.order_id = o.id
     JOIN products p ON oi.product_id = p.id
     WHERE o.status = 'completed'`
  );

  return {
    totalProducts,
    productsWithCompletedSales,
    productsCurrentlyInCarts,
    salesAgg
  };
}

module.exports = {
  getProductById,
  getProductOrderAggregates,
  getProductCartAggregates,
  getBestSellingProductsData,
  getWorstSellingProductsData,
  getProductsFrequentlyInCartsData,
  getCartWithoutPurchaseProductsData,
  getProductsWithNoCompletedSalesData,
  getRevenueByProductData,
  updateProductPriceData,
  getSummaryData
};
