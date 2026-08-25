const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const productPerformanceService = require('../admin/services/productPerformanceService');

// Dummy DB mock for unit tests that reach DB calls
const mockDb = {
  query: async () => [[]]
};

describe('productPerformanceService - Unit Tests', () => {

  describe('Option and Input Validation', () => {

    it('should reject invalid limit values across services', async () => {

      await assert.rejects(
        () => productPerformanceService.getBestSellingProducts({ limit: 0 }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getBestSellingProducts({ limit: -5 }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getBestSellingProducts({ limit: 'abc' }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getWorstSellingProducts({ limit: 1.5 }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getProductsFrequentlyInCarts({ limit: -1 }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getCartWithoutPurchaseProducts({ limit: 0 }, mockDb),
        /Invalid limit/
      );

      await assert.rejects(
        () => productPerformanceService.getRevenueByProduct({ limit: 'invalid' }, mockDb),
        /Invalid limit/
      );
    });

    it('should reject invalid sortBy modes in getBestSellingProducts', async () => {
      await assert.rejects(
        () => productPerformanceService.getBestSellingProducts({ sortBy: 'invalid_mode' }, mockDb),
        /Invalid sortBy mode/
      );

      await assert.rejects(
        () => productPerformanceService.getBestSellingProducts({ sortBy: 'DROP TABLE products' }, mockDb),
        /Invalid sortBy mode/
      );
    });

    it('should reject invalid product IDs in getProductPerformance', async () => {
      await assert.rejects(
        () => productPerformanceService.getProductPerformance(0, mockDb),
        /Invalid product ID/
      );

      await assert.rejects(
        () => productPerformanceService.getProductPerformance(-1, mockDb),
        /Invalid product ID/
      );

      await assert.rejects(
        () => productPerformanceService.getProductPerformance('not_a_number', mockDb),
        /Invalid product ID/
      );
    });

  });

  describe('updateProductPrice Price Validation', () => {

    it('should reject zero, negative, NaN, null, and non-numeric prices', async () => {

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, 0, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, -10.50, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, NaN, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, null, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, undefined, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, 'hello', mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, { price: 20 }, mockDb),
        /Invalid price/
      );

      await assert.rejects(
        () => productPerformanceService.updateProductPrice(1, true, mockDb),
        /Invalid price/
      );
    });

  });

});
