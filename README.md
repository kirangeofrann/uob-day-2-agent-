# E-Commerce Backend Starter - Merchandising & Product Performance API

Backend service layer and admin API endpoints designed to expose merchandising metrics and product performance analytics as agentic tools to an AI agent.

## Environment & Database Setup

1. Configure `.env` from `example.env`:
   ```env
   DB_HOST=127.0.0.1
   DB_USER=root
   DB_PASSWORD=mariadb
   DB_NAME=ecommerce
   PORT=3000
   ```

2. Seed database using `schema.sql` and `data.sql`:
   ```bash
   mysql -u root -pmariadb -h 127.0.0.1 < schema.sql
   mysql -u root -pmariadb -h 127.0.0.1 < data.sql
   ```

3. Start server:
   ```bash
   npm start # or node index.js
   ```

## Key Definitions & Business Logic

- **Definition of "Sales":** A sale is defined strictly as an order with `orders.status = 'completed'`. Cancelled, pending, processing, or shipping orders do NOT count towards sales or completed revenue.
- **Historical Price Limitation:** The `order_items` table does not store snapshot unit prices at purchase time. Calculated revenue uses the product's current price (`products.price`). Updating a product's price will reflect across historical product revenue calculations. No new database tables were added.

## Admin Product Performance API Endpoints

- `GET /admin/products/summary` - Compact executive summary of product performance & sales.
- `GET /admin/products/performance/:id` - Performance metrics for a single product.
- `GET /admin/products/best-selling?limit=5&sortBy=revenue` - Best-selling products (sorted by `revenue` or `units`).
- `GET /admin/products/worst-selling?limit=5&includeZeroSales=true` - Weakest performing products.
- `GET /admin/products/in-carts?limit=10` - Products frequently added to active carts.
- `GET /admin/products/cart-no-conversion?limit=10&zeroSalesOnly=false` - Cart interest with weak or zero completed sales.
- `GET /admin/products/no-sales` - All products with zero completed sales.
- `GET /admin/products/revenue?limit=20&includeZeroRevenue=true` - Product revenue analytics.
- `PATCH /admin/products/:id/price` - Update a product's price (`{ "price": 209.99 }`).

## Running Tests & Diagnostics

Run unit and integration tests:
```bash
npm test
```

Run diagnostic script:
```bash
node scripts/check-product-performance.js
```
