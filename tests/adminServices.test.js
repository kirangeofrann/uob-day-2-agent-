const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../database');

const adminProductServices = require('../admin/services/productServices');
const adminOrderServices = require('../admin/services/orderServices');
const adminDocumentServices = require('../admin/services/documentServices');
const adminPerformanceService = require('../admin/services/productPerformanceService');

describe('Admin Services - Regression Tests', () => {

  let dbAvailable = false;

  before(async () => {
    try {
      const connection = await pool.getConnection();
      connection.release();
      dbAvailable = true;
    } catch (err) {
      console.warn('Database connection unavailable for admin service regression tests.');
      dbAvailable = false;
    }
  });

  after(async () => {
    if (dbAvailable) {
      await pool.end();
    }
  });

  describe('admin/services/productServices', () => {

    it('getAllProducts - retrieves all products with category names', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const products = await adminProductServices.getAllProducts();
      assert.ok(Array.isArray(products));
      assert.ok(products.length > 0);
      assert.ok(products[0].id);
      assert.ok(products[0].name);
      assert.ok(products[0].category_name);
    });

    it('searchProductsByNaturalLanguage - searches name, brand, description using pure MySQL syntax', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const resultsName = await adminProductServices.searchProductsByNaturalLanguage('Multivitamin');
      assert.ok(Array.isArray(resultsName));
      assert.ok(resultsName.length > 0);
      assert.ok(resultsName.some(p => p.name.includes('Multi')));

      const resultsDesc = await adminProductServices.searchProductsByNaturalLanguage('muscle building');
      assert.ok(Array.isArray(resultsDesc));
      assert.ok(resultsDesc.length > 0);
      assert.ok(resultsDesc.some(p => p.name.includes('Whey')));

      const emptyResults = await adminProductServices.searchProductsByNaturalLanguage('');
      assert.deepEqual(emptyResults, []);
    });

    it('getProductById - retrieves single product by ID', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const product = await adminProductServices.getProductById(1);
      assert.ok(product);
      assert.equal(product.id, 1);
      assert.equal(product.name, 'Nature Made Multi for Him');
      assert.equal(product.category_name, 'Vitamins & Minerals');
    });

    it('getAllCategories - retrieves categories ordered by name', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const categories = await adminProductServices.getAllCategories();
      assert.ok(Array.isArray(categories));
      assert.ok(categories.length > 0);
      assert.ok(categories[0].name);
    });

    it('getAllTags & getProductTags - retrieves tags', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const tags = await adminProductServices.getAllTags();
      assert.ok(Array.isArray(tags));
      assert.ok(tags.length > 0);

      const productTags = await adminProductServices.getProductTags(1);
      assert.ok(Array.isArray(productTags));
    });

    it('getReviewsByProductId & getReviewById - retrieves product reviews', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const reviews = await adminProductServices.getReviewsByProductId(1);
      assert.ok(Array.isArray(reviews));
      assert.ok(reviews.length > 0);

      const review = await adminProductServices.getReviewById(reviews[0].id);
      assert.ok(review);
      assert.equal(review.id, reviews[0].id);
    });

    it('createProduct, updateProduct, setProductTags, and deleteProduct - CRUD lifecycle', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      // 1. Create a test product
      const newId = await adminProductServices.createProduct({
        category_id: 1,
        name: 'Test Multivitamin',
        brand: 'TestBrand',
        price: 15.99,
        imageUrl: 'https://example.com/test.png',
        description: 'Temporary regression test product',
        stock: 50
      });
      assert.ok(newId > 0);

      // 2. Fetch created product
      const created = await adminProductServices.getProductById(newId);
      assert.equal(created.name, 'Test Multivitamin');
      assert.equal(created.stock, 50);

      // 3. Update product
      await adminProductServices.updateProduct(newId, {
        category_id: 1,
        name: 'Updated Multivitamin',
        brand: 'TestBrand',
        price: 17.99,
        imageUrl: 'https://example.com/test.png',
        description: 'Updated description',
        stock: 45
      });
      const updated = await adminProductServices.getProductById(newId);
      assert.equal(updated.name, 'Updated Multivitamin');
      assert.equal(updated.price, 17.99);

      // 4. Set & get product tags
      await adminProductServices.setProductTags(newId, [1, 2]);
      const productTags = await adminProductServices.getProductTags(newId);
      assert.equal(productTags.length, 2);

      // 5. Delete test product
      await adminProductServices.deleteProduct(newId);
      const deleted = await adminProductServices.getProductById(newId);
      assert.equal(deleted, undefined);
    });

  });

  describe('admin/services/orderServices', () => {

    it('listOrders - retrieves orders joined with user details', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const orders = await adminOrderServices.listOrders();
      assert.ok(Array.isArray(orders));
      assert.ok(orders.length > 0);
      assert.ok(orders[0].id);
      assert.ok(orders[0].email);
    });

    it('getCompletedOrdersByDateRange & getCompletedOrdersByDateRangeForProduct', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const startDate = '2026-01-01';
      const endDate = '2026-12-31';

      const completedOrders = await adminOrderServices.getCompletedOrdersByDateRange(startDate, endDate);
      assert.ok(Array.isArray(completedOrders));
      assert.ok(completedOrders.length > 0);

      const productCompletedOrders = await adminOrderServices.getCompletedOrdersByDateRangeForProduct(startDate, endDate, 1);
      assert.ok(Array.isArray(productCompletedOrders));
    });

    it('tabulateSales - aggregates sales overall and by product', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const startDate = '2026-01-01';
      const endDate = '2026-12-31';

      const sales = await adminOrderServices.tabulateSales(startDate, endDate);
      assert.ok(sales);
      assert.ok(sales.overall);
      assert.ok(Array.isArray(sales.byProduct));
      assert.ok(Number(sales.overall.total_orders) > 0);
    });

    it('getLowStockProducts & getProductStock - stock queries', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const lowStock = await adminOrderServices.getLowStockProducts(10);
      assert.ok(Array.isArray(lowStock));

      const stock = await adminOrderServices.getProductStock(1);
      assert.ok(stock);
      assert.equal(stock.id, 1);
      assert.equal(typeof stock.stock, 'number');
    });

  });

  describe('admin/services/documentServices', () => {

    it('getByProductId & upsert - handles product documents', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      // Check document for product 1 if exists, or upsert a test doc for a temp product
      const newProdId = await adminProductServices.createProduct({
        category_id: 1,
        name: 'Doc Test Product',
        brand: 'TestBrand',
        price: 10.00,
        imageUrl: 'https://example.com/doc.png',
        description: 'Doc test',
        stock: 10
      });

      try {
        const docId = await adminDocumentServices.upsert(newProdId, {
          file_path: '/uploads/test_doc.pdf',
          content: 'Sample document content'
        });
        assert.ok(docId > 0);

        const doc = await adminDocumentServices.getByProductId(newProdId);
        assert.ok(doc);
        assert.equal(doc.file_path, '/uploads/test_doc.pdf');

        await adminDocumentServices.deleteChunks(docId);
      } finally {
        await adminProductServices.deleteProduct(newProdId);
      }
    });

  });

  describe('admin/services/productPerformanceService', () => {

    it('getProductPerformance - returns merchandising metrics', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const perf = await adminPerformanceService.getProductPerformance(1);
      assert.ok(perf);
      assert.equal(perf.id, 1);
      assert.equal(typeof perf.completedRevenue, 'number');
    });

    it('getBestSellingProducts & getWorstSellingProducts - sorts products by sales', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const best = await adminPerformanceService.getBestSellingProducts({ limit: 5 });
      assert.ok(Array.isArray(best));
      assert.ok(best.length > 0);

      const worst = await adminPerformanceService.getWorstSellingProducts({ limit: 5 });
      assert.ok(Array.isArray(worst));
      assert.ok(worst.length > 0);
    });

    it('getMerchandisingSummary - calculates dashboard summary', async (t) => {
      if (!dbAvailable) return t.skip('Database unavailable');

      const summary = await adminPerformanceService.getMerchandisingSummary();
      assert.ok(summary);
      assert.equal(typeof summary.totalProducts, 'number');
      assert.equal(typeof summary.completedRevenue, 'number');
    });

  });

});
