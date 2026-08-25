### Case 1: Discount Candidate

**Scenario:** The merchandising team wants to discount one product to improve sales.

**Task:** Ask the agent to recommend which product should be discounted and explain why.

**Expected reasoning:** The agent should compare weak-selling products against products that still show customer interest, such as active cart activity. It should avoid recommending a product simply because nobody wants it.


---

### Case 2: Stockout Risk

**Scenario:** The operations team wants to know whether any successful products are at risk of running out of stock.

**Task:** Ask the agent to identify the strongest-selling product with the greatest stock risk and justify the choice.

**Expected reasoning:** The agent must first establish which products sell well, then compare those products against current stock levels. High sales alone are not enough, and low stock alone is not enough.

---

### Case 3: Homepage Feature Selection

**Scenario:** The marketing team has space to feature one product prominently on the homepage.

**Task:** Ask the agent to choose a product that shows customer interest, is not already one of the strongest sellers, and has enough stock to support increased demand.

**Expected reasoning:** The agent needs to balance several signals: existing sales performance, cart interest, and inventory. The obvious bestseller may therefore not be the best recommendation.

